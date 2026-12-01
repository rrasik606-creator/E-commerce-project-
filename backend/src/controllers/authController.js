import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import User from "../models/User.js";
import Session from "../models/Session.js";
import { generateAccessToken,generateRefreshToken,hashRefreshToken } from "../utils/generateTokens.js";
import messages from "../utils/messages.js";
import { generateOtp,hashOtp } from "../utils/generateOtp.js";
import sendEmail from "../utils/sendEmail.js";

const refreshCookieOptions={
    httpOnly:true,
    secure:process.env.NODE_ENV==="production",
    sameSite:"lax",
    maxAge:7*24*60*60*1000,
    path:"/auth"
}

const accessCookieOptions={
    httpOnly:true,
    secure:process.env.NODE_ENV==="production",
    sameSite:"lax",
    maxAge:15*60*1000,
    path:"/"
}

export const register=async(req,res)=>{
    try{
        const {name,username,email,password}=req.body;

        if(!name||!username||!email||!password){
            return res.status(400).json({success:false,message:messages.ALL_FIELDS_REQUIRED});
        }

        const existingUser=await User.findOne({email:email.toLowerCase().trim()});

        if(existingUser){
            return res.status(409).json({success:false,message:messages.EMAIL_ALREADY_EXISTS});
        }

        const otp = generateOtp();

        const otpHash = hashOtp(otp);

        const user = await User.create({
            name:name.trim(),
            username:username.trim(),
            email:email.toLowerCase().trim(),
            password:password,
            isEmailVerified:false,
            emailVerificationOtpHash:otpHash,
            emailVerificationExpires:new Date(Date.now()+5*60*1000),
            otpAttempts:0,
            otpLastSentAt:new Date()
        });

        try{
            await sendEmail(
                email.toLowerCase().trim(),
                "VELORA - Email Verification",
                `
                <h2>Welcome to VELORA!</h2>
                <p>Your email verification OTP is:</p>
                <h1>${otp}</h1>
                <p>This OTP expires in 5 minutes.</p>
                `               
            );
        }
        catch(emailError){
            await User.deleteOne({_id:user._id});
            throw emailError;
        }


        return res.status(201).json({
            success:true,
            message:messages.REGISTRATION_SUCCESSFUL,
            email:user.email
        });
    }
    catch(error){
        if(error.code===11000){
            return res.status(409).json({success:false,message:messages.EMAIL_ALREADY_EXISTS})
        }
        console.log("REGISTER ERROR:",error);
        return res.status(500).json({success:false,message:messages.INTERNAL_SERVER_ERROR});
    }
};



export const verifyEmail = async (req, res) => {
    try {
        const { email, otp } = req.body;

        if (!email || !otp) {
            return res.status(400).json({
                success: false,
                message: messages.EMAIL_OTP_REQUIRED
            });
        }

        if (!/^\d{6}$/.test(otp)) {
            return res.status(400).json({
                success: false,
                message: messages.INVALID_OTP_FORMAT
            });
        }

        const user = await User.findOne({
            email: email.toLowerCase().trim()
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: messages.USER_NOT_FOUND
            });
        }

        if (user.isEmailVerified) {
            return res.status(400).json({
                success: false,
                message: messages.EMAIL_ALREADY_VERIFIED
            });
        }

        if (!user.emailVerificationOtpHash ||
            !user.emailVerificationExpires) {
            return res.status(400).json({
                success: false,
                message: messages.OTP_NOT_FOUND
            });
        }

        if (user.otpAttempts >= 5) {
            user.emailVerificationOtpHash = null;
            user.emailVerificationExpires = null;
            await user.save();

            return res.status(429).json({
                success: false,
                message: messages.OTP_MAX_ATTEMPTS
            });
        }

        if (user.emailVerificationExpires.getTime() <= Date.now()) {
            user.emailVerificationOtpHash = null;
            user.emailVerificationExpires = null;

            await user.save();

            return res.status(400).json({
                success: false,
                message: messages.OTP_EXPIRED
            });
        }

        const submittedOtpHash = hashOtp(otp);

        if (submittedOtpHash !== user.emailVerificationOtpHash) {
            user.otpAttempts += 1;

            if (user.otpAttempts >= 5) {
                user.emailVerificationOtpHash = null;
                user.emailVerificationExpires = null;
            }

            await user.save();

            return res.status(400).json({
                success: false,
                message: user.otpAttempts >= 5
                    ? messages.OTP_MAX_ATTEMPTS
                    : messages.INVALID_OTP
            });
        }

        user.isEmailVerified = true;
        user.emailVerificationOtpHash = null;
        user.emailVerificationExpires = null;
        user.otpAttempts = 0;
        user.otpResendWindowStart = null;
        user.otpLastSentAt = null;
        user.otpResendCount = 0;

        await user.save();

        return res.status(200).json({
            success: true,
            message: messages.EMAIL_VERIFIED_SUCCESSFULLY
        });

    } catch (error) {
        console.error("EMAIL VERIFICATION ERROR:", error);

        return res.status(500).json({
            success: false,
            message: messages.INTERNAL_SERVER_ERROR
        });
    }
};




export const resendOtp = async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({
                success: false,
                message: messages.EMAIL_REQUIRED
            });
        }

        const user = await User.findOne({
            email: email.toLowerCase().trim()
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: messages.USER_NOT_FOUND
            });
        }

        if (user.isEmailVerified) {
            return res.status(400).json({
                success: false,
                message: messages.EMAIL_ALREADY_VERIFIED
            });
        }

        const now = new Date();

        // Check 60-second cooldown
        if (user.otpLastSentAt) {
            const elapsedTime =
                now.getTime() - user.otpLastSentAt.getTime();

            const cooldown = 60 * 1000;

            if (elapsedTime < cooldown) {
                const remainingSeconds = Math.ceil(
                    (cooldown - elapsedTime) / 1000
                );

                return res.status(429).json({
                    success: false,
                    message: messages.OTP_RESEND_COOLDOWN,
                    retryAfter: remainingSeconds
                });
            }
        }

        // Check one-hour resend window
        const oneHour = 60 * 60 * 1000;

        let resendCount = user.otpResendCount || 0;
        let windowStart = user.otpResendWindowStart;

        if (
            !windowStart ||
            now.getTime() - windowStart.getTime() >= oneHour
        ) {
            resendCount = 0;
            windowStart = now;
        }

        if (resendCount >= 5) {
            return res.status(429).json({
                success: false,
                message: messages.OTP_RESEND_LIMIT
            });
        }

        // Generate new OTP
        const otp = generateOtp();
        const otpHash = hashOtp(otp);

        // Save new OTP details
        user.emailVerificationOtpHash = otpHash;

        user.emailVerificationExpires = new Date(
            now.getTime() + 5 * 60 * 1000
        );

        user.otpAttempts = 0;
        user.otpLastSentAt = now;
        user.otpResendCount = resendCount + 1;
        user.otpResendWindowStart = windowStart;

        await user.save();

        // Send new OTP email
        try {
            await sendEmail(
                user.email,
                "VELORA - Email Verification",
                `
                    <h2>VELORA Email Verification</h2>
                    <p>Your new verification OTP is:</p>
                    <h1>${otp}</h1>
                    <p>This OTP expires in 5 minutes.</p>
                `
            );
        } catch (emailError) {
            user.emailVerificationOtpHash = null;
            user.emailVerificationExpires = null;

            await user.save();

            throw emailError;
        }

        return res.status(200).json({
            success: true,
            message: messages.OTP_RESEND_SUCCESS
        });

    } catch (error) {
        console.error("RESEND OTP ERROR:", error);

        return res.status(500).json({
            success: false,
            message: messages.INTERNAL_SERVER_ERROR
        });
    }
};



export const login=async(req,res)=>{
    try{
        const {email,password}=req.body;

        if(!email||!password){
            return res.status(400).json({success:false,message:messages.EMAIL_PASSWORD_REQUIRED});
        }

        const user = await User.findOne({email:email.toLowerCase().trim()});

        if(!user){
           return res.status(401).json({success:false,message:messages.INVALID_CREDENTIALS});
        }

        if(user.blocked){
            return res.status(403).json({success:false,message:messages.ACCOUNT_BLOCKED});
        }

        const isPasswordValid=await bcrypt.compare(password,user.password);

        if(!isPasswordValid){
            return res.status(401).json({success:false,message:messages.INVALID_CREDENTIALS});
        }

        if(!user.isEmailVerified){
            return res.status(403).json({success:false,message:messages.VERIFY_EMAIL})
        }

        const accessToken=generateAccessToken(user);
        const refreshToken=generateRefreshToken(user);

        const refreshTokenHash=hashRefreshToken(refreshToken);

        await Session.create({
            userId:user._id,
            refreshTokenHash,
            expiresAt:new Date(Date.now()+7*24*60*60*1000)
        });

        res.cookie(
            "accessToken",
            accessToken,
            accessCookieOptions
        )

        res.cookie(
            "refreshToken",
            refreshToken,
            refreshCookieOptions
        )

        return res.status(200).json({
            success:true,
            message:messages.LOGIN_SUCCESSFUL,
            user:{
                id:user._id,
                name:user.name,
                username:user.username,
                email:user.email,
                role:user.role
            }
        });
    }
    catch(error){
        console.log("LOGIN ERROR:",error);
        res.status(500).json({success:false,message:messages.INTERNAL_SERVER_ERROR});
    }
};



export const refresh=async(req,res)=>{
    try{
        const token =req.cookies?.refreshToken;

        if(!token){
            return res.status(401).json({success:false,message:messages.REFRESH_TOKEN_REQUIRED});
        }

        let decoded;

        try{
         decoded=jwt.verify(
            token,
            process.env.REFRESH_TOKEN_SECRET
        );
        }
        catch(error){
            return res.status(401).json({success:false,message:messages.INVALID_REFRESH_TOKEN});
        }


        const user =await User.findById(decoded.userId);

        if(!user || user.blocked || !user.isEmailVerified){
            return res.status(401).json({success:false,message:messages.USER_NOT_FOUND_OR_BLOCKED});
        }

        const newRefreshToken=generateRefreshToken(user);

        const oldRefreshTokenHash = hashRefreshToken(token);
        const newRefreshTokenHash=hashRefreshToken(newRefreshToken)

        const session=await Session.findOneAndUpdate(
            {
                userId:user._id,
                refreshTokenHash:oldRefreshTokenHash,
                expiresAt:{$gt:new Date()}
            },
            {
                $set:{
                    refreshTokenHash:newRefreshTokenHash,
                    expiresAt:new Date(Date.now()+7*24*60*60*1000)
                }
            },
            {new:true}
        );

        if(!session){
            return res.status(401).json({success:false,message:messages.REFRESH_TOKEN_EXPIRED_OR_USED});
        }

        const newAccessToken=generateAccessToken(user);


        res.cookie(
            "accessToken",
            newAccessToken,
            accessCookieOptions
        )

        res.cookie(
            "refreshToken",
            newRefreshToken,
            refreshCookieOptions
        )

        return res.status(200).json({
            success:true,
            message:messages.TOKEN_REFRESHED,
            user:{
                id:user._id,
                name:user.name,
                username:user.username,
                email:user.email,
                role:user.role
            }
        });
    }
    catch(error){
        return res.status(500).json({success:false,message:messages.INTERNAL_SERVER_ERROR});
    }
};


export const logout=async(req,res)=>{
    try{
        const token=req.cookies?.refreshToken;
        
        if(token){
            const refreshTokenHash=hashRefreshToken(token);

            await Session.findOneAndDelete({refreshTokenHash})
        }

        res.clearCookie(
            "accessToken",
            {...accessCookieOptions,maxAge:undefined}
        )

        res.clearCookie(
            "refreshToken",
            {...refreshCookieOptions,maxAge:undefined}
        );

        return res.status(200).json({success:true,message:messages.LOGOUT_SUCCESSFUL});
    }
    catch(error){
        return res.status(500).json({
            success:false,
            message:messages.INTERNAL_SERVER_ERROR
        });
    }
};

export const profile=async(req,res)=>{
    try{
        const user=await User.findById(req.user.userId).select("-password");

        if(!user||user.blocked){
            return res.status(401).json({
                success:false,
                message:messages.USER_NOT_FOUND_OR_BLOCKED
            });
        }

        return res.status(200).json({
            success:true,
            user:{
                id:user._id,
                name:user.name,
                username:user.username,
                email:user.email,
                role:user.role
            }
        });
    }
    catch(error){
        return res.status(500).json({
            success:false,
            message:messages.INTERNAL_SERVER_ERROR
        });
    }
};
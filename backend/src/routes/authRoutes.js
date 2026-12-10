import express from "express";

import { register,login,refresh,logout,profile,verifyEmail,resendOtp } from "../controllers/authController.js";

import authMiddleware from "../middlewares/authMiddleware.js";
import validateMiddleware from "../middlewares/validateMiddleware.js";

import { registerValidator,loginValidator,verifyEmailValidator,resendOtpValidator } from "../validators/authValidator.js";

import { loginLimiter,registerLimiter,verifyEmailLimiter,resendOtpLimiter } from "../middlewares/rateLimitMiddleware.js";

import { googleAuth } from "../controllers/authController.js";

const router = express.Router();

router.post("/register",registerLimiter,registerValidator,validateMiddleware,register);
router.post("/login",loginLimiter,loginValidator,validateMiddleware,login);
router.post("/verify-email",verifyEmailLimiter,verifyEmailValidator,validateMiddleware,verifyEmail);
router.post("/resend-otp",resendOtpLimiter,resendOtpValidator,validateMiddleware,resendOtp);
router.post("/refresh",refresh);
router.post("/logout",logout);
router.get("/profile",authMiddleware,profile);
router.post("/google",googleAuth);

export default router ;
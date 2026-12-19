import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(

    {
        name:{
            type:String,
            required:true,
            trim:true
        },
        username:{
            type:String,
            required:true,
            trim:true
        },
        email:{
            type:String,
            required:true,
            unique:true,
            lowercase:true,
            trim:true
        },
        password:{
            type:String,
            required:true,
            minlength:8,
        },
        googleId:{
            type:String,
            unique:true,
            sparse:true
        },
        role:{
            type:String,
            enum:["user","admin"],
            default:"user"
        },
        blocked:{
            type:Boolean,
            default:false
        },
        isEmailVerified:{
            type:Boolean,
            default:false
        },
        emailVerificationOtpHash:{
            type:String,
            default:null
        },
        emailVerificationExpires:{
            type:Date,
            default:null
        },
        otpAttempts:{
            type:Number,
            default:0
        },
        otpLastSentAt:{
            type:Date,
            default:null
        },
        otpResendCount:{
            type:Number,
            default:0
        },
        otpResendWindowStart:{
            type:Date,
            default:null
        },
    },

    {timestamps:true}

);

userSchema.pre("save",async function () {
    if(!this.isModified("password")) return;
    this.password= await bcrypt.hash(this.password,10);
});

const User=mongoose.model("User",userSchema);

export default User;
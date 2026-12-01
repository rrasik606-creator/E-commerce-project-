import React from 'react';
import { useState,useEffect } from 'react';
import {useNavigate,Link} from 'react-router-dom';
import toast from 'react-hot-toast';
import { Eye,EyeOff } from 'lucide-react';

import { registerUser,verifyEmail,resendOtp } from '../../services/authService';


const Register = () => {
    // const [error,setError]=useState({name:"",username:"",email:"",password:"",confirmpassword:""});
    const[data,setData]=useState({name:"",username:"",email:"",password:"",confirmpassword:""});
    const[showPassword,setShowPassword]=useState(false);
    const[showConfirmPassword,setShowConfirmPassword]=useState(false);

    const [showOtpForm, setShowOtpForm] = useState(
    !!sessionStorage.getItem("verificationEmail")
    );

    const [otp, setOtp] = useState("");
    const [loading, setLoading] = useState(false);
    const [resending, setResending] = useState(false);
    const [countdown, setCountdown] = useState(() => {
        const resendAt = Number(sessionStorage.getItem("verificationResendAt"));
        return resendAt ? Math.max(0, Math.ceil((resendAt - Date.now()) / 1000)) : 0;
    });

    const [verificationEmail, setVerificationEmail] = useState(
        sessionStorage.getItem("verificationEmail") || ""
    );
    const [registering,setRegistering]=useState(false)

    useEffect(() => {
        if (countdown <= 0) return;

        const timer = setTimeout(() => {
            setCountdown(prev => prev - 1);
        }, 1000);

        return () => clearTimeout(timer);
    }, [countdown]);


    const navigate=useNavigate();
    
    const handleChange=(e)=>{
      setData({
        ...data,
        [e.target.name]:e.target.value
      });
    };


      const error={
        name:"",
        username:"",
        email:"",
        password:"",
        confirmpassword:""
      };


     if(data.name.trim()!==""){
         if(data.name.trim().length<=2){
           error.name="Enter valid information...";
         }
     }

     if(data.username.trim()!==""){
        if(data.username.trim().length<=2||data.username.trim().length>20){
         error.username="Username must be between 3 and 20 characters...";
        }
     }

     if(data.email.trim()!==""){
        if(!(/^[^\s@]+@[^\s@]+\.[^\s@]+$/).test(data.email)){
           error.email="Enter valid email...";
        }
     }

     if(data.password.trim()!==""){
        if(data.password.length<8){
           error.password="Password must be at least 8 characters...";
        }
     }

     if(data.confirmpassword!==""){
        if(data.password!==data.confirmpassword){
           error.confirmpassword="Password do not match...";
        }
     }

    const registerHandler=async(e)=>{

      e.preventDefault();

      if(data.name.trim()===""||data.username.trim()===""||data.email.trim()===""||data.password===""||data.confirmpassword===""){
        toast.error("Please fill all...")
        return
      }

      if(error.name||error.username||error.email||error.password||error.confirmpassword){
        toast.error("Enter valid datails...")
        return
      }

      try{

          setRegistering(true);

          const res=await registerUser({
            name:data.name.trim(),
            username:data.username.trim(),
            email:data.email.trim().toLowerCase(),
            password:data.password
          });

          const registeredEmail = res.email || data.email.trim().toLowerCase();

          setVerificationEmail(registeredEmail);
          setShowOtpForm(true);
          setOtp("");
          setCountdown(60);

          sessionStorage.setItem("verificationEmail",registeredEmail);
          sessionStorage.setItem("verificationResendAt", Date.now() + 60000);

          
          toast.success(res.message||"OTP sent to your email");
      }
      catch(err){
        console.log(err)
        toast.error(err.response?.data?.message||"Sorry, an error occured...");
      }
      finally{
        setRegistering(false);
      }
    }

    const verifyOtpHandler = async (e) => {
        e.preventDefault();

        if (!/^\d{6}$/.test(otp)) {
            toast.error("Enter a valid 6-digit OTP");
            return;
        }

        try {
            setLoading(true);

            const res = await verifyEmail(verificationEmail, otp);

            sessionStorage.removeItem("verificationEmail");
            sessionStorage.removeItem("verificationResendAt");

            toast.success(res.message || "Email verified successfully");
            navigate("/login", { replace: true });

        } catch (err) {
            toast.error(err.response?.data?.message || "OTP verification failed");
        } finally {
            setLoading(false);
        }
    };

    const resendOtpHandler = async () => {
        try {
            setResending(true);

            const res = await resendOtp(verificationEmail);

            setOtp("");

            const nextResendAt = Date.now() + 60000;
            sessionStorage.setItem("verificationResendAt", nextResendAt);
            setCountdown(60);

            toast.success(res.message || "New OTP sent");

        } catch (err) {
            toast.error(err.response?.data?.message || "Unable to resend OTP");
        } finally {
            setResending(false);
        }
    };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-10">

      <div className="w-full max-w-md">

        {/* REGISTER CARD */}
        <div className="bg-white border border-gray-200 rounded-2xl shadow-sm px-8 py-10">

          {/* LOGO */}
          <div className="flex justify-center mb-7">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-gray-900 text-lg font-bold text-white">
              V
            </div>
          </div>

          {/* HEADING */}
          <div className="text-center mb-8">
            <p className="text-xs font-semibold tracking-[3px] text-gray-500 uppercase">
              Create Account
            </p>

            <h1 className="mt-3 text-3xl font-semibold text-gray-900">
              Create your account
            </h1>

            <p className="mt-3 text-sm leading-6 text-gray-500">
              Join Velora and start your journey to timeless elegance.
            </p>
          </div>

          {showOtpForm ? (
            <form onSubmit={verifyOtpHandler}>

                <h2 className="text-xl font-semibold text-center mb-3">
                    Verify your email
                </h2>

                <p className="text-sm text-gray-500 text-center mb-6">
                    Enter the 6-digit OTP sent to {verificationEmail}
                </p>

                <input
                    type="text"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="Enter 6-digit OTP"
                    maxLength={6}
                    className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-gray-900"
                />

                <button
                    type="submit"
                    disabled={loading}
                    className="w-full mt-5 rounded-lg bg-gray-900 py-3.5 text-sm font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
                >
                    {loading ? "VERIFYING..." : "VERIFY EMAIL"}
                </button>

                <div className="mt-5 text-center text-sm">
                    {countdown > 0 ? (
                        <p className="text-gray-500">
                            Resend OTP in {countdown}s
                        </p>
                    ) : (
                        <button
                            type="button"
                            onClick={resendOtpHandler}
                            disabled={resending}
                            className="font-semibold text-gray-900 hover:underline"
                        >
                            {resending ? "SENDING..." : "Resend OTP"}
                        </button>
                    )}
                </div>

            </form>
          ) : (
          <>
          {/* FORM */}
          <form onSubmit={registerHandler}>

            {/* NAME */}
            <div className="mb-4">
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Full Name
              </label>

              <input
                type="text"
                placeholder="Enter your full name"
                name="name"
                value={data.name}
                onChange={handleChange}
                className={`w-full rounded-lg border px-4 py-3 text-sm outline-none transition ${
                  error.name
                    ? "border-red-400 focus:border-red-500"
                    : "border-gray-300 focus:border-gray-900"
                }`}
              />

              {error.name && (
                <p className="mt-2 text-xs text-red-500">
                  {error.name}
                </p>
              )}
            </div>

            {/* USERNAME */}
            <div className="mb-4">
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Username
              </label>

              <input
                type="text"
                placeholder="Enter your username"
                name="username"
                value={data.username}
                onChange={handleChange}
                className={`w-full rounded-lg border px-4 py-3 text-sm outline-none transition ${
                  error.username
                    ? "border-red-400 focus:border-red-500"
                    : "border-gray-300 focus:border-gray-900"
                }`}
              />

              {error.username && (
                <p className="mt-2 text-xs text-red-500">
                  {error.username}
                </p>
              )}
            </div>

            {/* EMAIL */}
            <div className="mb-4">
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Email Address
              </label>

              <input
                type="email"
                placeholder="Enter your email address"
                name="email"
                value={data.email}
                onChange={handleChange}
                className={`w-full rounded-lg border px-4 py-3 text-sm outline-none transition ${
                  error.email
                    ? "border-red-400 focus:border-red-500"
                    : "border-gray-300 focus:border-gray-900"
                }`}
              />

              {error.email && (
                <p className="mt-2 text-xs text-red-500">
                  {error.email}
                </p>
              )}
            </div>

            {/* PASSWORD */}
            <div className="mb-4">
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Password
              </label>

              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  name="password"
                  value={data.password}
                  onChange={handleChange}
                  className={`w-full rounded-lg border px-4 py-3 pr-12 text-sm outline-none transition ${
                    error.password
                      ? "border-red-400 focus:border-red-500"
                      : "border-gray-300 focus:border-gray-900"
                  }`}
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>

              {error.password && (
                <p className="mt-2 text-xs leading-5 text-red-500">
                  {error.password}
                </p>
              )}
            </div>
            
            {/* CONFIRM PASSWORD */}
            <div className="mb-6">
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Confirm Password
              </label>

              <div className="relative">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Confirm your password"
                  name="confirmpassword"
                  value={data.confirmpassword}
                  onChange={handleChange}
                  className={`w-full rounded-lg border px-4 py-3 pr-12 text-sm outline-none transition ${
                    error.confirmpassword
                      ? "border-red-400 focus:border-red-500"
                      : "border-gray-300 focus:border-gray-900"
                  }`}
                />

                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"
                >
                  {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>

              {error.confirmpassword && (
                <p className="mt-2 text-xs text-red-500">
                  {error.confirmpassword}
                </p>
              )}
            </div>

            {/* CREATE ACCOUNT BUTTON */}
            <button
              type="submit"
              disabled={registering}
              className="w-full rounded-lg bg-gray-900 py-3.5 text-sm font-semibold text-white transition hover:bg-gray-800"
            >
              {registering? "CREATING ACCOUNT..." : "CREATE ACCOUNT"}
            </button>

            {/* LOGIN */}
            <p className="mt-6 text-center text-sm text-gray-500">
              Already have an account?{" "}
              <Link
                to="/login"
                className="font-semibold text-gray-900 hover:underline"
              >
                Login
              </Link>
            </p>

          </form>
        </>
        )}
        </div>

        {/* FOOTER TEXT */}
        <p className="mt-6 text-center text-xs text-gray-400">
          © {new Date().getFullYear()} VELORA. All rights reserved.
        </p>

      </div>
    </div>
  )
}

export default Register;


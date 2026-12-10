import React from 'react'
import { useState } from 'react'
import { useNavigate,Link} from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { login } from '../../redux/slices/authslice'
import { loginUser,googleLogin } from '../../services/authService'
import toast from 'react-hot-toast'
import { Eye,EyeOff } from 'lucide-react'

import { GoogleLogin } from '@react-oauth/google';


const Login = () => {
  const[data,setData]=useState({email:"",password:""})
  const[showPassword,setShowPassword]=useState(false)
  // const[error,setError]=useState({})

  const navigate=useNavigate();
  const dispatch=useDispatch();
  
  const handleChange=(e)=>{
    setData({
      ...data,
      [e.target.name]:e.target.value
    });
  }

  const error={
    password:"",
    email:""
  };

  if(data.email.trim()!==""){
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())){
      error.email="Enter a valid email address..."
    }
  }

  if(data.password!==""){
    if(data.password.length<8){
      error.password="Password must be at least 8 characters...";
    }
  }

  const loginHandler=async(e)=>{
    e.preventDefault();

    if(data.email.trim()===""||data.password.trim()===""){
      toast.error("Please fill all fields...")
      return
    }

    if(error.email||error.password){
      toast.error("Enter valid details...");
      return
    }

    try{
      const res=await loginUser({email:data.email,password:data.password});

      const loggedUser=res.user;

      dispatch(login({user:loggedUser}))

      toast.success("login successful!");

      if(loggedUser.role==="admin"){
        navigate('/admin',{replace:true});
      }
      else{
        navigate('/', {replace:true});
        }
      }
    catch(error){
      // console.log(error)
      console.log("ERROR FROM FRONTEND LOGIN:",error)
      toast.error(error.response?.data?.message||"Something went wrong...");
    }
  }  

const handleGoogleSuccess = async (response) => {
    try {
        const data = await googleLogin(response.credential);

        const loggedUser = data.user;

        dispatch(login({ user: loggedUser }));

        toast.success("Google login successful!");

        if (loggedUser.role === "admin") {
            navigate("/admin", { replace: true });
        } else {
            navigate("/", { replace: true });
        }

    } catch (error) {
        console.log("GOOGLE LOGIN ERROR:", error);

        toast.error(
            error.response?.data?.message ||
            "Google login failed"
        );
    }
};

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-10">

      <div className="w-full max-w-md">

        {/* LOGIN CARD */}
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
              Welcome Back
            </p>

            <h1 className="mt-3 text-3xl font-semibold text-gray-900">
              Login to your account
            </h1>

            <p className="mt-3 text-sm leading-6 text-gray-500">
              Sign in to continue shopping your favorite watches
            </p>
          </div>

          {/* FORM */}
          <form onSubmit={loginHandler}>

            {/* EMAIL */}
            <div className="mb-5">
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Email 
              </label>

              <input
                type="email"
                placeholder="Enter your email"
                onChange={handleChange}
                name="email"
                value={data.email}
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
            <div className="mb-6">
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Password
              </label>
              <div className='relative'>
              <input
                type={showPassword?"text":"password"}
                placeholder="Enter your password"
                onChange={handleChange}
                name="password"
                value={data.password}
                className={`w-full rounded-lg border px-4 py-3 text-sm outline-none transition ${
                  error.password
                    ? "border-red-400 focus:border-red-500"
                    : "border-gray-300 focus:border-gray-900"
                }`}
              />
              <button
              type='button'
              onClick={()=>setShowPassword(!showPassword)}
              className='absolute right-3 top-1/2 -translate-y-1/2 text-gray-500'
              >
                {showPassword?<EyeOff size={20}/>:<Eye size={20}/>}
              </button>
              </div>

              {error.password && (
                <p className="mt-2 text-xs leading-5 text-red-500">
                  {error.password}
                </p>
              )}
            </div>

            {/* LOGIN BUTTON */}
            <button
              type="submit"
              className="w-full rounded-lg bg-gray-900 py-3.5 text-sm font-semibold text-white transition hover:bg-gray-800"
            >
              LOGIN
            </button>

            <div className="flex items-center gap-3 my-5">
                <div className="flex-1 border-t border-gray-300"></div>
                <span className="text-sm text-gray-500">OR</span>
                <div className="flex-1 border-t border-gray-300"></div>
            </div>

            <div className="flex justify-center">
                <GoogleLogin
                    onSuccess={handleGoogleSuccess}
                    onError={() => toast.error("Google login failed")}
                    theme="outline"
                    shape="rectangular"
                    size="large"
                    text="continue_with"
                    width="320"
                />
            </div>

            {/* REGISTER */}
            <p className="mt-6 text-center text-sm text-gray-500">
              Don't have an account?{" "}
              <Link
                to="/register"
                className="font-semibold text-gray-900 hover:underline"
              >
                Register
              </Link>
            </p>

          </form>
        </div>

        {/* FOOTER TEXT */}
        <p className="mt-6 text-center text-xs text-gray-400">
          © {new Date().getFullYear()} VELORA. All rights reserved.
        </p>

      </div>
    </div>
  )
}

export default Login


import api from "./api.js";

export const registerUser=async(userData)=>{
    const response=await api.post("/auth/register",userData);
    return response.data;
}

export const loginUser=async(credentials)=>{
    const response=await api.post("/auth/login",credentials);
    return response.data
}

export const verifyEmail = async (email,otp) => {
    const response = await api.post("/auth/verify-email",{email,otp});
    return response.data
}

export const resendOtp = async(email) =>{
    const response =await api.post("/auth/resend-otp",{email});
    return response.data;
}

export const logoutUser=async()=>{
    const response=await api.post("/auth/logout");
    return response.data
}

export const getCurrentUser=async()=>{
    const response=await api.get("/auth/profile");
    return response.data
}

export const googleLogin = async(credential)=>{
    const response = await api.post("/auth/google",{credential});
    return response.data
}
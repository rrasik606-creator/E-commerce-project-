// import nodemailer from "nodemailer";

// let transporter = null;

// const getTransporter = () => {
//     if(!transporter){
//         const port = Number(process.env.EMAIL_PORT) || 587;

//         transporter = nodemailer.createTransport({
//             host:process.env.EMAIL_HOST || "smtp.gmail.com",
//             port,
//             secure:port===465,
//             auth:{
//                 user:process.env.EMAIL_USER,
//                 pass:process.env.EMAIL_PASS
//             }
//         });
//     }

//     return transporter;
// }
// const sendEmail = async (to,subject,html) => {
//     const mailer = getTransporter();

//     await mailer.sendMail({
//         from:`"VELORA" <${process.env.EMAIL_USER}>`,
//         to,
//         subject,
//         html
//     });
// };

// export default sendEmail;


import {Resend} from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

const sendEmail = async (to,subject,html)=>{
    const {data,error} = await resend.emails.send({
        from:`VELORA <${process.env.EMAIL_USER}>`,
        to,
        subject,
        html
    });

    if(error){
        throw new Error(error.message);
    }

    return data;
};

export default sendEmail;
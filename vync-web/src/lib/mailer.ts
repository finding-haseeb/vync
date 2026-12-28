import nodemailer from "nodemailer";

// Returns false instead of throwing, so a mail problem never undoes the action
// that triggered it.
export const sendEmail = async (
  to: string,
  subject: string,
  text: string,
  html?: string,
) => {
  const user = process.env.MAILER_EMAIL;
  const pass = process.env.MAILER_PASSWORD;
  if (!user || !pass) {
    console.warn("MAILER_EMAIL / MAILER_PASSWORD not set, email not sent");
    return false;
  }
  try {
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user, pass },
    });
    await transporter.sendMail({ from: user, to, subject, text, html });
    return true;
  } catch (error) {
    console.error("Email failed:", error instanceof Error ? error.message : error);
    return false;
  }
};

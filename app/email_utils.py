import smtplib
from email.mime.text import MIMEText
from config import Config

def send_verification_email(to_email: str, token: str):
    # Verification link
    link = f"http://localhost:5000/auth/verify-email?token={token}"

    # Modern HTML email with gradient and animations
    html_content = f"""
    <html>
        <head>
            <style>
                body {{
                    margin: 0;
                    padding: 0;
                    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                }}
                .container {{
                    max-width: 600px;
                    margin: 40px auto;
                    background: white;
                    border-radius: 20px;
                    overflow: hidden;
                    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
                }}
                .header {{
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    padding: 40px 30px;
                    text-align: center;
                }}
                .header h1 {{
                    color: white;
                    margin: 0;
                    font-size: 28px;
                    font-weight: 600;
                }}
                .content {{
                    padding: 40px 30px;
                    color: #333;
                }}
                .content h2 {{
                    color: #333;
                    font-size: 24px;
                    margin-bottom: 20px;
                }}
                .content p {{
                    font-size: 16px;
                    line-height: 1.6;
                    color: #666;
                    margin-bottom: 15px;
                }}
                .button {{
                    display: inline-block;
                    padding: 16px 40px;
                    margin: 25px 0;
                    font-size: 16px;
                    font-weight: 600;
                    color: white;
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    text-decoration: none;
                    border-radius: 10px;
                    box-shadow: 0 8px 20px rgba(102, 126, 234, 0.4);
                    transition: transform 0.3s ease;
                }}
                .link-box {{
                    background: #f8f9fa;
                    padding: 15px;
                    border-radius: 8px;
                    margin-top: 20px;
                    word-break: break-all;
                }}
                .link-box p {{
                    margin: 5px 0;
                    font-size: 14px;
                }}
                .link-text {{
                    color: #667eea;
                    font-family: monospace;
                    font-size: 13px;
                }}
                .footer {{
                    background: #f8f9fa;
                    padding: 30px;
                    text-align: center;
                    color: #999;
                    font-size: 14px;
                    border-top: 1px solid #e0e0e0;
                }}
                .footer p {{
                    margin: 5px 0;
                }}
                .icon {{
                    font-size: 48px;
                    margin-bottom: 10px;
                }}
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <div class="icon">✨</div>
                    <h1>Welcome to Our Platform!</h1>
                </div>
                <div class="content">
                    <h2>Verify Your Email Address</h2>
                    <p>Hi there! 👋</p>
                    <p>Thank you for signing up! We're excited to have you on board. To get started and access all features, please verify your email address by clicking the button below:</p>
                    
                    <center>
                        <a href="{link}" class="button">
                            ✓ Verify My Email
                        </a>
                    </center>
                    
                    <p style="margin-top: 30px; color: #999; font-size: 14px;">This verification link will expire in 24 hours for security reasons.</p>
                    
                    <div class="link-box">
                        <p style="margin-bottom: 10px; color: #666; font-weight: 600;">Or copy and paste this link:</p>
                        <p class="link-text">{link}</p>
                    </div>
                </div>
                <div class="footer">
                    <p>If you didn't create an account, please ignore this email.</p>
                    <p style="margin-top: 15px;">© 2024 MyApp. All rights reserved.</p>
                </div>
            </div>
        </body>
    </html>
    """

    msg = MIMEText(html_content, "html")
    msg['Subject'] = '✨ Verify Your Email - Welcome to MyApp!'
    msg['From'] = Config.SMTP_USER
    msg['To'] = to_email

    # Send email via SMTP
    with smtplib.SMTP(Config.SMTP_HOST, Config.SMTP_PORT) as server:
        server.starttls()
        server.login(Config.SMTP_USER, Config.SMTP_PASS)
        server.send_message(msg)

    print(f"Verification email sent to {to_email}")


def send_reset_email(to_email: str, token: str):
    # Use explicit host/port matching the API server so the reset page can call the API
    link = f"http://127.0.0.1:5000/static/reset.html?token={token}"  # FRONTEND PAGE

    html = f"""
    <html>
        <head>
            <style>
                body {{
                    margin: 0;
                    padding: 0;
                    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                }}
                .container {{
                    max-width: 600px;
                    margin: 40px auto;
                    background: white;
                    border-radius: 20px;
                    overflow: hidden;
                    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
                }}
                .header {{
                    background: linear-gradient(135deg, #f97316 0%, #dc2626 100%);
                    padding: 40px 30px;
                    text-align: center;
                }}
                .header h1 {{
                    color: white;
                    margin: 0;
                    font-size: 28px;
                    font-weight: 600;
                }}
                .content {{
                    padding: 40px 30px;
                    color: #333;
                }}
                .content h2 {{
                    color: #333;
                    font-size: 24px;
                    margin-bottom: 20px;
                }}
                .content p {{
                    font-size: 16px;
                    line-height: 1.6;
                    color: #666;
                    margin-bottom: 15px;
                }}
                .button {{
                    display: inline-block;
                    padding: 16px 40px;
                    margin: 25px 0;
                    font-size: 16px;
                    font-weight: 600;
                    color: white;
                    background: linear-gradient(135deg, #f97316 0%, #dc2626 100%);
                    text-decoration: none;
                    border-radius: 10px;
                    box-shadow: 0 8px 20px rgba(249, 115, 22, 0.4);
                }}
                .warning-box {{
                    background: #fef3c7;
                    border-left: 4px solid #f59e0b;
                    padding: 15px;
                    border-radius: 8px;
                    margin: 20px 0;
                }}
                .warning-box p {{
                    margin: 5px 0;
                    color: #92400e;
                    font-size: 14px;
                }}
                .link-box {{
                    background: #f8f9fa;
                    padding: 15px;
                    border-radius: 8px;
                    margin-top: 20px;
                    word-break: break-all;
                }}
                .link-box p {{
                    margin: 5px 0;
                    font-size: 14px;
                }}
                .link-text {{
                    color: #dc2626;
                    font-family: monospace;
                    font-size: 13px;
                }}
                .footer {{
                    background: #f8f9fa;
                    padding: 30px;
                    text-align: center;
                    color: #999;
                    font-size: 14px;
                    border-top: 1px solid #e0e0e0;
                }}
                .footer p {{
                    margin: 5px 0;
                }}
                .icon {{
                    font-size: 48px;
                    margin-bottom: 10px;
                }}
                .security-tips {{
                    background: #f0f9ff;
                    border-radius: 8px;
                    padding: 20px;
                    margin-top: 25px;
                }}
                .security-tips h3 {{
                    color: #0c4a6e;
                    font-size: 16px;
                    margin-bottom: 10px;
                }}
                .security-tips ul {{
                    margin: 10px 0;
                    padding-left: 20px;
                }}
                .security-tips li {{
                    color: #075985;
                    font-size: 14px;
                    margin: 8px 0;
                    line-height: 1.5;
                }}
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <div class="icon">🔐</div>
                    <h1>Password Reset Request</h1>
                </div>
                <div class="content">
                    <h2>Reset Your Password</h2>
                    <p>Hi there,</p>
                    <p>We received a request to reset your password. If you made this request, click the button below to create a new password:</p>
                    
                    <center>
                        <a href="{link}" class="button">
                            🔑 Reset My Password
                        </a>
                    </center>
                    
                    <div class="warning-box">
                        <p><strong>⚠️ Security Notice:</strong></p>
                        <p>• This link will expire in 1 hour</p>
                        <p>• This link can only be used once</p>
                        <p>• Never share this link with anyone</p>
                    </div>
                    
                    <div class="link-box">
                        <p style="margin-bottom: 10px; color: #666; font-weight: 600;">Or copy and paste this link:</p>
                        <p class="link-text">{link}</p>
                    </div>
                    
                    <div class="security-tips">
                        <h3>🛡️ Password Security Tips:</h3>
                        <ul>
                            <li>Use at least 8 characters with a mix of letters, numbers, and symbols</li>
                            <li>Avoid using personal information or common words</li>
                            <li>Don't reuse passwords from other accounts</li>
                            <li>Consider using a password manager</li>
                        </ul>
                    </div>
                </div>
                <div class="footer">
                    <p><strong>Didn't request a password reset?</strong></p>
                    <p>You can safely ignore this email. Your password will remain unchanged.</p>
                    <p style="margin-top: 20px; color: #dc2626; font-weight: 600;">If you're concerned about your account security, please contact our support team immediately.</p>
                    <p style="margin-top: 15px;">© 2024 MyApp. All rights reserved.</p>
                </div>
            </div>
        </body>
    </html>
    """

    msg = MIMEText(html, "html")
    msg["Subject"] = "🔐 Password Reset Request - MyApp"
    msg["From"] = Config.SMTP_USER
    msg["To"] = to_email

    with smtplib.SMTP(Config.SMTP_HOST, Config.SMTP_PORT) as server:
        server.starttls()
        server.login(Config.SMTP_USER, Config.SMTP_PASS)
        server.send_message(msg)

    print(f"Password reset email sent to {to_email}")
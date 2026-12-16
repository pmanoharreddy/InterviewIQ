import "./Signup.css";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import QuestionDeck from "../components/QuestionDeck";
import { afterSignIn, notifyAccountChanged } from "../session";
import { api, requestError } from "../config";

const initialErrors = {
    fullName: "",
    email: "",
    password: ""
};

const initialFormData = {
    fullName: "",
    email: "",
    password: ""
};

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Signup() {

    const navigate = useNavigate();
    const { state } = useLocation();

    const [formData, setFormData] = useState(initialFormData);
    const [errors, setErrors] = useState(initialErrors);
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const handleChange = (e) => {

        const { name, value } = e.target;

        setFormData(prev => ({
            ...prev,
            [name]: value
        }));

        setErrors(prev => ({
            ...prev,
            form: "",
            [name]: ""
        }));
    };

    const validateForm = () => {

        const validationErrors = { ...initialErrors };
        let isValid = true;

        const fullName = formData.fullName.trim();
        const email = formData.email.trim();
        const password = formData.password.trim();

        if (fullName === "") {
            validationErrors.fullName = "Full Name is required.";
            isValid = false;
        }

        if (email === "") {
            validationErrors.email = "Email is required.";
            isValid = false;
        } else if (!emailRegex.test(email)) {
            validationErrors.email = "Enter a valid email.";
            isValid = false;
        }

        if (password === "") {
            validationErrors.password = "Password is required.";
            isValid = false;
        } else if (new TextEncoder().encode(formData.password).length > 72) {
            validationErrors.password = "Choose a shorter password (72 bytes maximum).";
            isValid = false;
        } else if (password.length < 8) {
            validationErrors.password =
                "Password must be at least 8 characters.";
            isValid = false;
        }

        return {
            validationErrors,
            isValid
        };
    };

    const handleSubmit = async (e) => {

        e.preventDefault();

        if (loading) return;
        const { validationErrors, isValid } = validateForm();

        setErrors(validationErrors);

        if (!isValid) {
            return;
        }

        try {

            setLoading(true);
            const { data } = await api.post("/auth/signup", formData);

            setFormData(initialFormData);
            setErrors(initialErrors);

            if (data.user?.id) notifyAccountChanged(data.user.id);
            navigate(afterSignIn(state?.from), { replace: true });

        } catch (err) {

            setErrors(prev => ({
                ...prev,
                form: requestError(err, "Could not reach InterviewIQ. Please try again."),
            }));

        } finally {
            setLoading(false);
        }
    };

    return (

        <section className="signup">

            <Link to="/" className="auth-logo wordmark">
                InterviewIQ
            </Link>

            <div className="signup-container">

                <div className="signup-form">
                    <h1>Create an account</h1>
                    <p>Save your answers and feedback after each interview.</p>

                    <form onSubmit={handleSubmit}>

                        <label htmlFor="name">
                            Full name
                        </label>

                        <input
                            id="name"
                            aria-invalid={Boolean(errors.fullName)}
                            aria-describedby={errors.fullName ? "fullName-error" : undefined}
                            name="fullName"
                            type="text"
                            placeholder="Enter your full name"
                            autoComplete="name"
                            value={formData.fullName}
                            onChange={handleChange}
                        />

                        {
                            errors.fullName &&
                            <p className="error" id="fullName-error" role="alert">
                                {errors.fullName}
                            </p>
                        }

                        <label htmlFor="email">
                            Email
                        </label>

                        <input
                            id="email"
                            aria-invalid={Boolean(errors.email)}
                            aria-describedby={errors.email ? "email-error" : undefined}
                            name="email"
                            type="email"
                            placeholder="Enter your email"
                            autoComplete="email"
                            value={formData.email}
                            onChange={handleChange}
                        />

                        {
                            errors.email &&
                            <p className="error" id="email-error" role="alert">
                                {errors.email}
                            </p>
                        }

                        <label htmlFor="password">
                            Password
                        </label>

                        <div className="password-box">

                            <input
                                id="password"
                                aria-invalid={Boolean(errors.password)}
                                aria-describedby={errors.password ? "password-error" : undefined}
                                name="password"
                                type={showPassword ? "text" : "password"}
                                placeholder="At least 8 characters"
                                autoComplete="new-password"
                                value={formData.password}
                                onChange={handleChange}
                            />

                            <button
                                type="button"
                                className="toggle-password"
                                onClick={() =>
                                    setShowPassword(!showPassword)
                                }
                                aria-label={
                                    showPassword
                                        ? "Hide Password"
                                        : "Show Password"
                                }
                            >
                                {
                                    showPassword
                                        ? <FaEyeSlash />
                                        : <FaEye />
                                }
                            </button>

                        </div>

                        {
                            errors.password &&
                            <p className="error" id="password-error" role="alert">
                                {errors.password}
                            </p>
                        }

                        {errors.form && <p className="error" role="alert">{errors.form}</p>}
                        <button
                            disabled={loading}
                            type="submit"
                            className="signup-btn"
                        >
                            {loading ? "Creating account..." : "Create account"}
                        </button>

                    </form>

                    <p className="login-link">

                        Already have an account?

                        <Link to="/login" state={state}>
                            Sign in
                        </Link>

                    </p>

                </div>
                <aside className="auth-samples"><QuestionDeck /></aside>
            </div>
        </section>

    );
}

export default Signup;

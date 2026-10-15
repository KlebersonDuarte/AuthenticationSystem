import {BrowserRouter, Route, Routes} from "react-router-dom";
import Login from "./pages/login/login";
import Dashboard from "./pages/dashboard/dashboard";
import Register from "./pages/register/register";
import Home from "./pages/home/home";
import VerifyEmail from "./pages/verifyEmail/verifyEmail";
import CheckEmail from "./pages/checkEmail/checkEmail";
import ResendVerification from "./pages/resendVerification/resendVerification";

function App() {



  return (
    <>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/register" element={<Register />} />
          <Route path="/check-email" element={<CheckEmail />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/resend-verification" element={<ResendVerification />} />
        </Routes>
      </BrowserRouter>
    </>
  );
}

export default App;

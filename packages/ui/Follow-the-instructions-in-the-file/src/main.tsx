import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
// prettier-ignore
import WorkerSearch from "./Worker-Search.tsx";
import WorkerProfile from "./Worker-Profile.tsx";
import DocumentUpload from "./Document-Upload.tsx";
import BookService from "./Book-Service.tsx";
import VerificationQueue from "./Verification-Queue.tsx";
import DiscoverRemix from "./Discover-Remix.tsx";
import WebSearch from "./Web-Search.tsx";
import WebProfile from "./Web-Profile.tsx";
import WebVerification from "./Web-Verification.tsx";
import WebBooking from "./Web-Booking.tsx";
import MessageAarav from "./Message-Aarav.tsx";
import AaravSReviews from "./Aarav’s-Reviews.tsx";
import SignIn from "./Sign-In.tsx";
import CreateAccount from "./Create-Account.tsx";
import WebSignIn from "./Web-Sign-In.tsx";
import WebSignUp from "./Web-Sign-Up.tsx";
import Welcome from "./Welcome.tsx";
import HowItWorks from "./How-It-Works.tsx";
import BecomeAPro from "./Become-a-Pro.tsx";
import SupportCenter from "./Support-Center.tsx";
import WebWelcome from "./Web-Welcome.tsx";
import WebHowItWorks from "./Web-How-It-Works.tsx";
import WebBecomeAPro from "./Web-Become-a-Pro.tsx";
import WebSupport from "./Web-Support.tsx";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<WorkerSearch />} />
        <Route path="/worker-search" element={<WorkerSearch />} />
        <Route path="/worker-profile" element={<WorkerProfile />} />
        <Route path="/document-upload" element={<DocumentUpload />} />
        <Route path="/book-service" element={<BookService />} />
        <Route path="/verification-queue" element={<VerificationQueue />} />
        <Route path="/discover-remix" element={<DiscoverRemix />} />
        <Route path="/web-search" element={<WebSearch />} />
        <Route path="/web-profile" element={<WebProfile />} />
        <Route path="/web-verification" element={<WebVerification />} />
        <Route path="/web-booking" element={<WebBooking />} />
        <Route path="/message-aarav" element={<MessageAarav />} />
        <Route path="/aarav’s-reviews" element={<AaravSReviews />} />
        <Route path="/sign-in" element={<SignIn />} />
        <Route path="/create-account" element={<CreateAccount />} />
        <Route path="/web-sign-in" element={<WebSignIn />} />
        <Route path="/web-sign-up" element={<WebSignUp />} />
        <Route path="/welcome" element={<Welcome />} />
        <Route path="/how-it-works" element={<HowItWorks />} />
        <Route path="/become-a-pro" element={<BecomeAPro />} />
        <Route path="/support-center" element={<SupportCenter />} />
        <Route path="/web-welcome" element={<WebWelcome />} />
        <Route path="/web-how-it-works" element={<WebHowItWorks />} />
        <Route path="/web-become-a-pro" element={<WebBecomeAPro />} />
        <Route path="/web-support" element={<WebSupport />} />
      </Routes>
    </BrowserRouter>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

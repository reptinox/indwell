import { Routes, Route } from "react-router-dom";

import Header from "./components/Header";
import BottomNav from "./components/BottomNav";
import Home from "./pages/Home";
import FindVerses from "./pages/FindVerses";
import Bible from "./pages/Bible";
import Profile from "./pages/Profile";
import Login from "./pages/Login";
import SignUp from "./pages/SignUp";
import Memorize from "./pages/Memorize";
import MyVerses from "./pages/MyVerses";
import Memory from "./pages/Memory";
import AllVerses from "./pages/AllVerses";
import FolderVerses from "./pages/FolderVerses";
import Memorization from "./pages/Memorization";
import MemorizationOptions from "./pages/MemorizationOptions";
import ProgressiveRecall from "./pages/ProgressiveRecall";
import FirstLetterRecall from "./pages/FirstLetterRecall";
import TestYourself from "./pages/TestYourself";
import MemorizationCategory from "./pages/MemorizationCategory";
import RequireAuth from "./auth/RequireAuth";
import VerifyEmail from "./pages/VerifyEmail";
import ScrollToTop from "./components/ScrollToTop";

// Scripture browsing is public. 
// RequireAuth gates the profile, saved passages, and practice routes.
function App() {
  return (
    <>
      <ScrollToTop />
      <Header />
      <BottomNav />

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/find" element={<FindVerses />} />
        <Route path="/find/:topic" element={<FindVerses />} />
        <Route path="/bible" element={<Bible />} />

        <Route element={<RequireAuth />}>
          <Route path="/profile" element={<Profile />} />
          <Route path="/memorize" element={<Memorize />} />
          <Route path="/my-verses" element={<MyVerses />} />
          <Route path="/memory" element={<Memory />} />
          <Route path="/my-verses/all" element={<AllVerses />} />
          <Route path="/my-verses/folders/:id" element={<FolderVerses />} />
          <Route path="/memorization" element={<Memorization />} />
          <Route
            path="/memorization/:passageId"
            element={<MemorizationOptions />}
          />
          <Route
            path="/memorization/:passageId/recall"
            element={<ProgressiveRecall />}
          />
          <Route
            path="/memorization/:passageId/first-letter"
            element={<FirstLetterRecall />}
          />
          <Route
            path="/memorization/:passageId/test"
            element={<TestYourself />}
          />
          <Route
            path="/memorization/category/:category"
            element={<MemorizationCategory />}
          />
        </Route>

        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<SignUp />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
      </Routes>
    </>
  );
}

export default App;

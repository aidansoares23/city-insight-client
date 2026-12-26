import { useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { DEV_USERS, setDevUser } from "@/lib/devUser";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";

import { useAuth } from "@/auth/authContext";
import { Button } from "@/components/ui/Button.jsx";
import ErrorMessage from "@/components/ui/ErrorMessage.jsx";
import CityImage, { PhotoCredit } from "@/components/city/CityImage";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useAiStatus } from "@/hooks/useAiStatus";
import { safeReturnTo, friendlyReturnTo } from "@/lib/routing";
import { COOKIES_BLOCKED_MESSAGE, cookiesDisabled, signInErrorMessage } from "@/lib/signInErrors";

const PHOTO_SLUG = "san-francisco-ca";

const PERKS = [
  "Review cities you’ve lived in. Reviews show without your name or photo.",
  "Save cities to come back to.",
];
const ASK_PERK = "Ask questions about any city.";

const linkClass = "text-ink underline decoration-sky-soft decoration-2 underline-offset-4 hover:decoration-ink";

/** A tall city photo beside the form on wide screens. */
function SidePhoto() {
  return (
    <figure className="hidden lg:block">
      <div className="aspect-[4/5] overflow-hidden rounded-3xl bg-sky-wash">
        <CityImage slug={PHOTO_SLUG} name="San Francisco" size="large" eager />
      </div>
      <PhotoCredit slug={PHOTO_SLUG} className="mt-2" />
    </figure>
  );
}

export default function Login() {
  const { user, loginWithGoogleIdToken, logout, refreshSessionUser } = useAuth();
  const { ask } = useAiStatus();
  const perks = ask ? [...PERKS, ASK_PERK] : PERKS;
  const navigate = useNavigate();
  const location = useLocation();

  const returnTo = safeReturnTo(location.state?.returnTo) || "/account";
  const [error, setError] = useState("");

  usePageTitle(user ? "Signed in" : "Sign in", { noindex: true });

  return (
    <div className="animate-in fade-in duration-300">
      <div className="mx-auto grid max-w-5xl items-center gap-12 py-6 sm:py-12 lg:grid-cols-2 lg:gap-16">
        <SidePhoto />

        <div className="mx-auto w-full max-w-md lg:mx-0">
          {user ? (
            <>
              <p className="eyebrow">Signed in</p>
              <h1 className="mt-2 text-4xl font-semibold tracking-tight text-ink">You’re all set</h1>
              <p className="mt-3 text-slate-600">
                Signed in as <span className="font-medium text-ink">{user.displayName || user.email}</span>.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  className="group"
                  onClick={() => navigate(returnTo, { replace: true })}
                >
                  Continue to {friendlyReturnTo(returnTo)}
                  <ArrowRight className="ml-1.5 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Button>
                <Button type="button" variant="ghost" onClick={logout}>
                  Sign out
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="eyebrow">Sign in</p>
              <h1 className="mt-2 text-4xl font-semibold tracking-tight text-ink">Welcome to City Insight</h1>
              <p className="mt-3 text-slate-600">
                Browsing is open to everyone. Sign in with Google to add your own voice.
              </p>

              <ul className="mt-6 divide-y divide-line border-y border-line">
                {perks.map((perk) => (
                  <li key={perk} className="py-3 text-[15px] leading-relaxed text-slate-600">
                    {perk}
                  </li>
                ))}
              </ul>

              <div className="mt-8">
                <GoogleLogin
                  onSuccess={async (res) => {
                    try {
                      const idToken = res.credential;
                      if (!idToken) throw new Error("Missing Google Credential");
                      await loginWithGoogleIdToken(idToken);
                      navigate(returnTo, { replace: true });
                    } catch (e) {
                      console.error(e);
                      setError(signInErrorMessage(e));
                    }
                  }}
                  onError={(err) => {
                    console.error("Google Login Error", err);
                    setError("Sign-in failed. Please try again.");
                  }}
                  size="large"
                  text="continue_with"
                  shape="pill"
                  width={300}
                  logo_alignment="left"
                />
              </div>

              {import.meta.env.DEV && (
                <div className="mt-6 rounded-2xl border border-dashed border-line px-5 py-4">
                  <p className="text-xs font-medium text-slate-500">Local dev only: sign in without Google</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {DEV_USERS.map((u) => (
                      <Button
                        key={u.id}
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          setDevUser(u.id);
                          await refreshSessionUser();
                          navigate(returnTo, { replace: true });
                        }}
                      >
                        {u.label}
                      </Button>
                    ))}
                  </div>
                </div>
              )}

              <ErrorMessage message={error || (cookiesDisabled() ? COOKIES_BLOCKED_MESSAGE : "")} className="mt-4" />

              <p className="mt-6 text-sm leading-relaxed text-slate-500">
                No account yet? Signing in creates one. After that you’ll go to {friendlyReturnTo(returnTo)}. The{" "}
                <Link to="/privacy" target="_blank" rel="noopener noreferrer" className={linkClass}>
                  privacy policy
                </Link>{" "}
                says what we keep.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

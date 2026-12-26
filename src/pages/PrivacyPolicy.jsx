import { Link } from "react-router-dom";
import PageHero from "@/components/layout/PageHero";
import { usePageTitle } from "@/hooks/usePageTitle";
import PageSection from "@/components/layout/PageSection";

/** Calm policy section: anchor, heading, body. */

/** One "what we keep" line: the thing, then what we do with it. */
function Item({ title, children }) {
  return (
    <div className="grid gap-1 py-4 sm:grid-cols-[12rem_1fr] sm:gap-6">
      <dt className="font-medium text-ink">{title}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export default function PrivacyPolicy() {
  usePageTitle("Privacy Policy");

  return (
    <div className="animate-in fade-in duration-300">
      <PageHero
        title="Privacy"
        description="Last updated December 26, 2026. City Insight is an independent site, built and maintained by one person. Here’s what it keeps about you and why."
      />

      <div className="space-y-16">
        <PageSection prose id="short" title="The short version">
          <ul className="list-disc space-y-2 pl-5">
            <li>You can browse everything without an account.</li>
            <li>
              Reviews are public but anonymous: city pages show your ratings, comment, answers and how you know
              the city (if you say), never your name or photo.
            </li>
            <li>
              No ads and no tracking across sites. We count visits anonymously, without cookies, and we don’t
              sell or share your data for marketing.
            </li>
            <li>You can delete your account and everything tied to it from your account page.</li>
          </ul>
        </PageSection>

        <PageSection prose id="collect" title="What we keep">
          <dl className="divide-y divide-line border-y border-line">
            <Item title="Your Google profile">
              When you sign in with Google, Google shares your name, email address, profile photo and whether
              your email is verified. We store these to run your account; only you see them, on your account
              page. You can change the name we show you. We never see your Google password.
            </Item>
            <Item title="Reviews">
              Your ratings, plus anything optional you add: a comment, short answers to the review questions, and
              whether you live there, used to, or visited (and for how many years). Stored with your account so you can edit or delete them and so
              each person gets one review per city. They appear publicly on the city page without your name or
              photo, and they feed the city’s average ratings.
            </Item>
            <Item title="Saved cities and reactions">
              The cities you save (with the city’s review count and rent on the day you saved it, so we can
              tell you what’s changed) and the reviews you react to, so we can show them back to you and count
              reactions.
            </Item>
            <Item title="Questions and answers">
              Questions you ask locals and answers you write, with how you know the city if you say. They appear
              publicly on the city page without your name or photo. We keep that they came from your account so
              you can see them on your account page and so the asker can be told about new answers.
            </Item>
            <Item title="Your city and interests">
              The city you say you live in and the interests you pick, kept with your account to tailor day trips
              and city pages. If you’re not signed in, they stay in your browser only, and move to your account if
              you sign in.
            </Item>
            <Item title="Move plans">
              What you tell the planner (where you live and work, your housing budget and rent, who’s moving,
              your priorities and any notes) and the plan it makes. Only you can see your plans, on your
              account page, and you can delete each one there.
            </Item>
            <Item title="Reports">
              If you report a review, question or answer, we keep the reason, any note you add and that it came from your account,
              so an admin can look at it. The person who wrote it isn’t told who reported it. Reports are deleted once
              the review is handled.
            </Item>
            <Item title="Your priorities">
              If you set what matters to you for livability (in City Match or your account), we keep those
              settings with your account. If you’re not signed in, they stay in your browser only, and move to
              your account if you sign in.
            </Item>
            <Item title="Feedback">
              What you write in Send feedback, the page you sent it from, and a way to reach you if you choose to
              give one. If you add details, we keep what you choose there, and your browser name and screen size
              only if you tick that box. It isn’t linked to your account; we only note whether you were signed in.
            </Item>
            <Item title="Ask">
              Your questions and the answers, so a conversation can continue. If you’re signed in, the
              conversation is linked to your account, and we count questions to keep usage within a daily
              limit. We also keep a log of questions and answers to fix problems and watch costs; it’s deleted
              with your account.
            </Item>
            <Item title="One cookie">
              A sign-in cookie that keeps you signed in for up to 7 days. It can’t be read by scripts on the
              page. We don’t use advertising or analytics cookies.
            </Item>
            <Item title="Visit counts">
              We use Vercel Web Analytics to count visits: which page was opened, the site that linked to it,
              and the country, device type and browser. It uses no cookies and doesn’t identify you or follow you
              to other sites.
            </Item>
            <Item title="Request logs">
              Like most sites, our hosting providers record basic request details such as IP address and
              browser. We also use IP addresses briefly to rate-limit abuse. If the site breaks in your browser,
              it sends us the error, the page and which version of the site you had, without your IP address
              or account, and only use it to fix the problem.
            </Item>
          </dl>
        </PageSection>

        <PageSection prose id="others" title="Who else sees it">
          <p>We only use outside services to run the site:</p>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <span className="font-medium text-ink">Google</span> for sign-in, and Google Cloud Firestore,
              where accounts and everything listed above are stored.
            </li>
            <li>
              <span className="font-medium text-ink">Anthropic</span> (Claude), which receives your Ask
              questions to write the answers, and your planner answers and notes to write your plan. We don’t
              send your name or email with them.
            </li>
            <li>
              <span className="font-medium text-ink">Render and Vercel</span>, which host the site and its
              server. Vercel also provides the anonymous visit counts.
            </li>
            <li>
              <span className="font-medium text-ink">OpenStreetMap</span> and{" "}
              <span className="font-medium text-ink">Google Fonts</span>, which your browser loads map tiles
              and fonts from. Like any website, they can see your IP address.
            </li>
          </ul>
          <p>We don’t use your data to train AI models.</p>
        </PageSection>

        <PageSection prose id="delete" title="Deleting it">
          <p>
            Delete any review from the city page or your{" "}
            <Link
              to="/account"
              className="text-ink underline decoration-sky-soft decoration-2 underline-offset-4 hover:decoration-ink"
            >
              account page
            </Link>
            . Deleting your account there removes your profile, reviews, questions and answers, move plans, saved cities,
            reactions, reports and Ask conversations, including the Ask log, straight away. Request logs kept by our hosts may stay for a
            while.
          </p>
          <p>
            City Insight is run by one person and may be taken offline at any time. We make no promises about
            keeping data long term. Feedback you sent isn’t tied to your account; to have it removed, ask through
            Send feedback.
          </p>
        </PageSection>

        <PageSection prose id="contact" title="Contact">
          <p>
            For questions or requests about your data, use{" "}
            <span className="font-medium text-ink">Send feedback</span> at the bottom of any page and include a way
            to reach you.
          </p>
        </PageSection>
      </div>
    </div>
  );
}

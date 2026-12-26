import { Link } from "react-router-dom";
import PageHero from "@/components/layout/PageHero";
import { usePageTitle } from "@/hooks/usePageTitle";
import PageSection from "@/components/layout/PageSection";

/** Calm terms section: anchor, heading, body. */

const linkClass = "text-ink underline decoration-sky-soft decoration-2 underline-offset-4 hover:decoration-ink";

export default function Terms() {
  usePageTitle("Terms of Use");

  return (
    <div className="animate-in fade-in duration-300">
      <PageHero
        title="Terms of use"
        description="Last updated December 26, 2026. By using City Insight you agree to these terms. City Insight is an independent site, built and maintained by one person; “we” below means that person."
      />

      <div className="space-y-16">
        <PageSection prose id="use" title="Using the site">
          <p>Use City Insight lawfully and in good faith. Please don’t:</p>
          <ul className="list-disc space-y-2 pl-5">
            <li>Post false, misleading or defamatory reviews, questions or answers.</li>
            <li>Make extra accounts to get around one review per city or to push scores around.</li>
            <li>Scrape, reverse-engineer or overload any part of the service.</li>
            <li>Use it in a way that breaks the law or someone else’s rights.</li>
          </ul>
          <p>We may remove content or suspend accounts that break these terms.</p>
        </PageSection>

        <PageSection prose id="content" title="What you post">
          <p>
            You own the reviews, questions and answers you write. By posting one, you let City Insight show it
            on the site, free of charge and without exclusivity.
          </p>
          <p>
            They appear on city pages without your name or photo. Even so, please keep personal details out
            of what you write.
          </p>
          <p>
            You can edit or delete your reviews whenever you like, and deleted reviews disappear from the site
            straight away. You can change an answer by answering again. Questions and answers are removed when
            you delete your account; to have one removed sooner, use Send feedback at the bottom of any page.
            See the{" "}
            <Link to="/privacy" target="_blank" rel="noopener noreferrer" className={linkClass}>
              privacy policy
            </Link>{" "}
            for what we keep and how to delete your account.
          </p>
        </PageSection>

        <PageSection prose id="data" title="About the data">
          <p>
            City Insight brings together public data (U.S. Census, FBI Crime Data Explorer, OpenAQ, OpenStreetMap)
            and reviews from residents. Some text is written by AI: the overview on each city page, the
            answers in Ask and the write-up in move plans. AI text can be wrong, so treat it as a starting point.
          </p>
          <p>
            Public data can be one to five years old, reviews are individual opinions, and scores change as new
            data and reviews come in.{" "}
            <Link to="/methodology" target="_blank" rel="noopener noreferrer" className={linkClass}>
              How it works
            </Link>{" "}
            explains where each number comes from.
          </p>
          <p>
            Don’t rely on City Insight alone for housing, moving or money decisions. Check official, current
            sources first.
          </p>
        </PageSection>

        <PageSection prose id="disclaimer" title="Disclaimer">
          <div className="space-y-3 rounded-3xl bg-canvas px-5 py-5 sm:px-6">
            <p>
              City Insight is provided <span className="font-medium text-ink">as is</span>, with no promise that
              it’s accurate, complete or fit for any particular purpose. Its maintainer makes no guarantees
              about uptime, data correctness or how long the service will stay online.
            </p>
            <p>
              As far as the law allows, its maintainer isn’t liable for any damage from using or relying on
              City Insight.
            </p>
          </div>
        </PageSection>

        <PageSection prose id="contact" title="Contact">
          <p>
            Questions, problems or a review you think breaks these terms? Use{" "}
            <span className="font-medium text-ink">Send feedback</span> at the bottom of any page. Add a way to
            reach you if you’d like a reply.
          </p>
          <p>We may update these terms; the date at the top shows when they last changed.</p>
        </PageSection>
      </div>
    </div>
  );
}

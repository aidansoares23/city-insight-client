import { Link } from "react-router-dom";
import CityImage from "@/components/city/CityImage";
import { useApiResource } from "@/hooks/useApiResource";
import { usePersonal } from "@/auth/personal";
import { prettyCityFromSlug } from "@/lib/cities";
import { fetchMonthlyClimate, thisMonth } from "@/lib/yourCity";

const linkClass = "font-medium text-ink underline decoration-sky-soft decoration-2 underline-offset-4";

/** The top of Account: where you live and what this month is like there. */
export default function YourCityCard() {
  const { homeCity } = usePersonal();
  const climate = useApiResource(fetchMonthlyClimate, [], { enabled: Boolean(homeCity), initial: {} });

  if (!homeCity) {
    return (
      <div className="rounded-2xl bg-canvas px-6 py-5">
        <p className="text-[17px] text-ink">Where do you live?</p>
        <p className="mt-1 text-sm text-slate-600">
          Set your city to see day trips that suit this month and questions from people thinking of moving there.{" "}
          <Link to="/your-city" className={linkClass}>
            Set your city
          </Link>
        </p>
      </div>
    );
  }

  const name = prettyCityFromSlug(homeCity);
  const info = thisMonth(climate.data?.[homeCity], new Date().getMonth());
  return (
    <Link
      to="/your-city"
      className="group grid overflow-hidden rounded-2xl bg-canvas outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] sm:grid-cols-[14rem_1fr]"
    >
      <div className="aspect-[16/9] bg-sky-wash sm:aspect-auto">
        <CityImage slug={homeCity} name={name} />
      </div>
      <div className="px-6 py-5">
        <p className="text-xs font-medium text-slate-500">Your city</p>
        <p className="mt-1 text-xl font-semibold tracking-tight text-ink decoration-sky-soft decoration-2 underline-offset-4 group-hover:underline">
          {name}
        </p>
        {info && (
          <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
            {info.words} this {info.month}: highs around {info.high}°, {info.rainy}. {info.nextLine}
          </p>
        )}
        <p className="mt-3 text-sm font-medium text-sky-deep">Day trips and questions →</p>
      </div>
    </Link>
  );
}

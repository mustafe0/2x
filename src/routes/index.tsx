import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { Heart, MapPin, MessagesSquare, ShieldCheck } from "lucide-react";
import { Logo, LogoWordmark } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:type", content: "website" },
      { title: "Nava — Meet people nearby" },
      {
        name: "description",
        content:
          "Join Nava to meet verified people near you. Build your profile, discover matches by location, share posts and chat privately.",
      },
      { property: "og:title", content: "Nava — Meet people nearby" },
      {
        property: "og:description",
        content: "Verified profiles, location-based discovery, private chat. Join Nava today.",
      },
    ],
  }),
  component: Landing,
});

const features = [
  { icon: MapPin, title: "Nearby first", body: "Discover people in your city, then your region." },
  { icon: ShieldCheck, title: "Camera verified", body: "Every profile starts with a live photo." },
  { icon: Heart, title: "Real matches", body: "Like someone back and a match opens a chat." },
  { icon: MessagesSquare, title: "Private chat", body: "Text, photos, video and voice notes." },
];

function Landing() {
  const { loading, user, profile } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading || !user) return;
    void navigate({ to: profile?.onboarding_completed ? "/home" : "/onboarding", replace: true });
  }, [loading, user, profile, navigate]);

  return (
    <div className="min-h-screen overflow-x-hidden bg-background">
      <header className="safe-top mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5">
        <LogoWordmark />
        <Button asChild variant="secondary" className="rounded-full">
          <Link to="/auth">Sign in</Link>
        </Button>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-24">
        <section className="flex flex-col items-center pt-10 text-center md:pt-20">
          <Logo size="xl" className="drop-shadow-2xl" />
          <h1 className="mt-8 max-w-3xl text-4xl font-black leading-tight md:text-6xl">
            Meet people <span className="text-gradient-brand">near you</span> on Nava
          </h1>
          <p className="mt-5 max-w-xl text-base text-muted-foreground md:text-lg">
            A modern dating and social experience: verified profiles, discovery by location, a
            shared feed and private conversations.
          </p>
          <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Button
              asChild
              size="lg"
              className="rounded-full bg-gradient-brand text-primary-foreground hover:opacity-90"
            >
              <Link to="/auth" search={{ mode: "signup" }}>
                Create your account
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="rounded-full">
              <Link to="/auth">I already have an account</Link>
            </Button>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">Adults 18+ only.</p>
        </section>

        <section className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <div key={f.title} className="surface-card rounded-3xl p-5">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-brand">
                <f.icon className="h-5 w-5 text-primary-foreground" />
              </div>
              <h2 className="mt-4 text-base font-semibold">{f.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{f.body}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}

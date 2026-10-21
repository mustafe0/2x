import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Camera, Check, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { getSignedUrl, removeMedia, uploadMedia, validateFile } from "@/lib/media";
import { friendlyError, isAdult } from "@/lib/tayo";

export const Route = createFileRoute("/onboarding")({
  head: () => ({
    meta: [
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:type", content: "website" },
      { title: "Set up your Navos profile" },
      { name: "description", content: "Add your photos, take a verification photo and tell people about yourself." },
      { property: "og:title", content: "Set up your Navos profile" },
      { property: "og:description", content: "Add photos and complete your Navos profile." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Onboarding,
});

type Slot = { path: string; url: string | null };

function Onboarding() {
  const { loading, user, profile, refresh } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [photos, setPhotos] = useState<(Slot | null)[]>([null, null, null, null]);
  const [verify, setVerify] = useState<Slot | null>(null);
  const [busy, setBusy] = useState(false);
  const [gender, setGender] = useState<"male" | "female" | "unspecified" | "">("");
  const [dob, setDob] = useState("");
  const [bio, setBio] = useState("");
  const galleryRefs = useRef<(HTMLInputElement | null)[]>([]);
  const cameraRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!user) void navigate({ to: "/auth", replace: true });
    else if (profile?.onboarding_completed) void navigate({ to: "/home", replace: true });
  }, [loading, user, profile, navigate]);

  useEffect(() => {
    if (profile?.bio) setBio(profile.bio);
  }, [profile?.bio]);

  async function handleFile(file: File | undefined, index: number, fromCamera: boolean) {
    if (!file || !user) return;
    const problem = validateFile(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image.");
      return;
    }
    setBusy(true);
    try {
      const { path } = await uploadMedia("profile-photos", user.id, file);
      const url = await getSignedUrl("profile-photos", path);
      if (fromCamera) {
        if (verify) await removeMedia("profile-photos", verify.path);
        setVerify({ path, url });
      } else {
        setPhotos((prev) => {
          const next = [...prev];
          const old = next[index];
          if (old) void removeMedia("profile-photos", old.path);
          next[index] = { path, url };
          return next;
        });
      }
    } catch (error) {
      toast.error("Upload failed. Please try again.");
      console.error(error);
    } finally {
      setBusy(false);
    }
  }

  function removePhoto(index: number) {
    setPhotos((prev) => {
      const next = [...prev];
      const old = next[index];
      if (old) void removeMedia("profile-photos", old.path);
      next[index] = null;
      return next;
    });
  }

  async function finish() {
    if (!user) return;
    if (!photos[0] || !verify) {
      toast.error("Please add your photos first.");
      return;
    }
    if (!gender) {
      toast.error("Please choose how you identify.");
      return;
    }
    if (!dob) {
      toast.error("Please enter your date of birth.");
      return;
    }
    if (!isAdult(dob)) {
      toast.error("You must be 18 or older to use Navos.");
      return;
    }
    setBusy(true);
    try {
      const rows = [
        { user_id: user.id, url: verify.path, position: 0, is_primary: true, from_camera: true },
        ...photos
          .filter((p): p is Slot => Boolean(p))
          .map((p, i) => ({
            user_id: user.id,
            url: p.path,
            position: i + 1,
            is_primary: false,
            from_camera: false,
          })),
      ];
      const { error: photoError } = await supabase.from("profile_photos").insert(rows);
      if (photoError) throw photoError;

      const { error } = await supabase
        .from("profiles")
        .update({
          gender,
          date_of_birth: dob,
          bio: bio.trim().slice(0, 500),
          primary_photo_url: verify.path,
          camera_verified: true,
          onboarding_completed: true,
        })
        .eq("id", user.id);
      if (error) throw error;

      await supabase
        .from("user_preferences")
        .upsert({ user_id: user.id }, { onConflict: "user_id" });

      await refresh();
      toast.success("Your profile is live!");
      void navigate({ to: "/home", replace: true });
    } catch (error) {
      toast.error(friendlyError(error));
      console.error(error);
    } finally {
      setBusy(false);
    }
  }

  const steps = ["Photos", "Verification", "About you"];

  return (
    <div className="min-h-screen overflow-x-hidden bg-background px-5 pb-16 pt-8">
      <div className="mx-auto w-full max-w-lg">
        <div className="flex items-center gap-3">
          <Logo size="md" />
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold">Set up your profile</h1>
            <p className="text-xs text-muted-foreground">Step {step + 1} of 3 · {steps[step]}</p>
          </div>
        </div>

        <div className="mt-4 flex gap-2">
          {steps.map((s, i) => (
            <span
              key={s}
              className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-gradient-brand" : "bg-secondary"}`}
            />
          ))}
        </div>

        {step === 0 && (
          <section className="surface-card mt-6 rounded-3xl p-5">
            <h2 className="text-lg font-semibold">Add up to 4 photos</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              The first photo is required. You can replace any of them later.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              {photos.map((slot, i) => (
                <div key={i} className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-secondary">
                  {slot?.url ? (
                    <>
                      <img src={slot.url} alt="" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removePhoto(i)}
                        aria-label="Remove photo"
                        className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-background/80"
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => galleryRefs.current[i]?.click()}
                      className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted-foreground"
                    >
                      <ImagePlus className="h-6 w-6" />
                      <span className="text-xs">{i === 0 ? "Required" : "Optional"}</span>
                    </button>
                  )}
                  <input
                    ref={(el) => {
                      galleryRefs.current[i] = el;
                    }}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      void handleFile(e.target.files?.[0], i, false);
                      e.target.value = "";
                    }}
                  />
                </div>
              ))}
            </div>
            <Button
              className="mt-5 w-full rounded-full bg-gradient-brand text-primary-foreground hover:opacity-90"
              disabled={!photos[0] || busy}
              onClick={() => setStep(1)}
            >
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Continue
            </Button>
          </section>
        )}

        {step === 1 && (
          <section className="surface-card mt-6 rounded-3xl p-5">
            <h2 className="text-lg font-semibold">Verify it's really you</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Take a new photo with your camera to continue. This becomes your main profile photo and
              cannot be chosen from your gallery.
            </p>
            <div className="mt-5 aspect-square overflow-hidden rounded-3xl bg-secondary">
              {verify?.url ? (
                <img src={verify.url} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-muted-foreground">
                  <Camera className="h-10 w-10" />
                  <span className="text-sm">No photo taken yet</span>
                </div>
              )}
            </div>
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="user"
              className="hidden"
              onChange={(e) => {
                void handleFile(e.target.files?.[0], 0, true);
                e.target.value = "";
              }}
            />
            <Button
              variant="outline"
              className="mt-5 w-full rounded-full"
              disabled={busy}
              onClick={() => cameraRef.current?.click()}
            >
              <Camera className="mr-2 h-4 w-4" />
              {verify ? "Retake photo" : "Open camera"}
            </Button>
            <p className="mt-2 text-center text-xs text-muted-foreground">
              If your camera is blocked, allow camera access in your browser settings and try again.
            </p>
            <div className="mt-4 flex gap-2">
              <Button variant="ghost" className="rounded-full" onClick={() => setStep(0)}>
                Back
              </Button>
              <Button
                className="flex-1 rounded-full bg-gradient-brand text-primary-foreground hover:opacity-90"
                disabled={!verify || busy}
                onClick={() => setStep(2)}
              >
                Continue
              </Button>
            </div>
          </section>
        )}

        {step === 2 && (
          <section className="surface-card mt-6 space-y-5 rounded-3xl p-5">
            <div>
              <h2 className="text-lg font-semibold">About you</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                This is what other people see on your profile.
              </p>
            </div>
            <div className="space-y-2">
              <Label>I am</Label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ["male", "Male"],
                    ["female", "Female"],
                    ["unspecified", "Prefer not to say"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setGender(value)}
                    className={`rounded-2xl border px-3 py-3 text-xs font-medium transition-colors ${
                      gender === value
                        ? "border-transparent bg-gradient-brand text-primary-foreground"
                        : "border-border bg-secondary text-muted-foreground"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="dob">Date of birth</Label>
              <Input id="dob" type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
              <p className="text-xs text-muted-foreground">You must be 18 or older.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="bio">Bio</Label>
              <Textarea
                id="bio"
                rows={4}
                maxLength={500}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell people what you're into…"
              />
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" className="rounded-full" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button
                className="flex-1 rounded-full bg-gradient-brand text-primary-foreground hover:opacity-90"
                disabled={busy}
                onClick={() => void finish()}
              >
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
                Finish
              </Button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

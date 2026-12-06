import { LandingPage } from "@/components/LandingPage";
import { PhotoboothApp } from "@/components/PhotoboothApp";

interface HomePageProps {
  searchParams: Promise<{ b?: string | string[] }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const rawBooth = params?.b;
  const boothId = typeof rawBooth === "string" ? rawBooth : null;

  // Preserve 100% compatibility for existing & shared invite links (/?b=SESSION_ID)
  if (boothId) {
    return <PhotoboothApp initialBoothId={boothId} />;
  }

  return <LandingPage />;
}

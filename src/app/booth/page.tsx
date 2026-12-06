import { PhotoboothApp } from "@/components/PhotoboothApp";

interface BoothPageProps {
  searchParams: Promise<{ b?: string | string[] }>;
}

export default async function BoothPage({ searchParams }: BoothPageProps) {
  const params = await searchParams;
  const rawBooth = params?.b;
  const boothId = typeof rawBooth === "string" ? rawBooth : null;

  return <PhotoboothApp initialBoothId={boothId} />;
}

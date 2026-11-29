import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/loading/page-skeleton";
import { CourseDetail } from "@/features/learning/components/course-detail";

export const metadata: Metadata = { title: "Course" };

export default async function CoursePage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CourseDetail courseId={courseId} />
    </Suspense>
  );
}

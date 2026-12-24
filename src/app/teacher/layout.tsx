import { requireTeacher } from '@/lib/auth'

/**
 * Teacher pages: the role check runs here, before the loading screen, so
 * people who may not open them still get a plain 404 (as before). Each page
 * checks again; the result is cached, so that costs nothing.
 */
export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  await requireTeacher()
  return <>{children}</>
}

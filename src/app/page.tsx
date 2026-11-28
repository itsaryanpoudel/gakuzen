import Link from 'next/link'
import { LEARNING_SECTIONS } from '@/lib/constants'

export default function HomePage() {
  return (
    <>
      <section className="relative overflow-hidden px-5 py-20 sm:py-28">
        <span
          aria-hidden
          className="pointer-events-none absolute -right-10 -top-10 select-none font-heading text-[18rem] leading-none text-ink/[0.04] sm:text-[24rem]"
        >
          学
        </span>

        <div className="relative mx-auto max-w-3xl">
          <h1 className="font-heading text-4xl leading-tight text-ink sm:text-5xl">
            Learn Japanese. Live in Japan. Keep growing.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-ink/70">
            Gakuzen helps you prepare for the JLPT, practice for Japan&rsquo;s
            driving test, and learn the everyday knowledge that makes life
            here easier — with your progress tracked every step of the way.
          </p>

          <div className="mt-10 flex flex-wrap items-center gap-6">
            <Link
              href="/register"
              className="rounded-sm bg-indigo px-6 py-3 text-base font-medium text-paper hover:bg-indigo/90"
            >
              Create Free Account
            </Link>
            <Link href="/login" className="text-base text-ink/70 hover:text-ink">
              Already a member? Login here
            </Link>
          </div>
        </div>
      </section>

      <section className="border-t border-sand/60 px-5 py-16">
        <div className="mx-auto max-w-3xl">
          <h2 className="font-heading text-2xl text-ink">Three ways to learn</h2>
          <ul className="mt-8 divide-y divide-sand/60">
            {LEARNING_SECTIONS.map((section) => (
              <li
                key={section.slug}
                className="flex items-start justify-between gap-6 py-6"
              >
                <div>
                  <p className="font-heading text-lg text-ink">{section.name}</p>
                  <p className="mt-1 text-sm text-ink/60">{section.description}</p>
                </div>
                <span
                  className={
                    section.status === 'available'
                      ? 'shrink-0 rounded-sm bg-indigo/10 px-3 py-1 text-xs font-medium text-indigo'
                      : 'shrink-0 rounded-sm bg-sand/40 px-3 py-1 text-xs font-medium text-ink/50'
                  }
                >
                  {section.status === 'available' ? 'Available now' : 'Coming soon'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-t border-sand/60 px-5 py-16">
        <div className="mx-auto max-w-3xl">
          <h2 className="font-heading text-2xl text-ink">
            Built for students living and studying in Japan
          </h2>
          <p className="mt-4 max-w-xl text-ink/70">
            Whether you&rsquo;re preparing for an exam or settling into daily
            life, Gakuzen keeps a record of what you&rsquo;ve learned and
            what to study next — so progress is never lost.
          </p>
        </div>
      </section>
    </>
  )
}

import { Container, EmergencyDisclaimer, PageHeader } from "@/components/ui/Primitives";

export type InfoSection = { heading: string; body: React.ReactNode };

/** Shared shell for static informational pages. */
export function InfoPage({
  eyebrow,
  title,
  lead,
  sections,
  disclaimer = false,
  children,
}: {
  eyebrow?: string;
  title: string;
  lead: string;
  sections?: InfoSection[];
  disclaimer?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <Container className="py-12 sm:py-16">
      <PageHeader eyebrow={eyebrow} title={title} description={lead} />
      {disclaimer && <div className="mb-8"><EmergencyDisclaimer /></div>}
      <div className="mx-auto max-w-4xl space-y-8">
        {sections?.map((section) => (
          <section key={section.heading} className="card p-6 sm:p-8">
            <h2 className="text-xl font-bold text-charcoal-900">{section.heading}</h2>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-gray-700">{section.body}</div>
          </section>
        ))}
        {children}
      </div>
    </Container>
  );
}

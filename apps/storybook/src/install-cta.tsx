import { buttonVariants } from '@interlace/ui/button-variants';

/**
 * The Storybook's one primary CTA (ENG-2, apps/storybook/ENGAGEMENT.md): leave the
 * reference for the registry, where every component is a one-line install.
 * Rendered by Welcome.mdx, the landing page.
 */
export function InstallCta() {
  return (
    <a
      href="https://ds.interlace.tools"
      data-cta="primary"
      className={buttonVariants({ variant: 'default', size: 'lg' })}
    >
      Install from the registry
    </a>
  );
}

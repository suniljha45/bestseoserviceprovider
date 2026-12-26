import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, ChevronRight, Clock, Phone } from "lucide-react";
import { getCategories, getPostBySlug, getPosts, getRelatedPosts, getSettings, getTags } from "@/lib/content/repository";
import { RelatedPostCard } from "@/components/blog/RelatedPostCard";
import { AuthorAvatar } from "@/components/blog/AuthorAvatar";
import { QuickLeadForm } from "@/components/forms/QuickLeadForm";
import { BrandIcon } from "@/components/ui/BrandIcon";
import { breadcrumbLd, jsonLd } from "@/lib/seo";
import { absoluteUrl, formatDate, formatPhone, responseTime, telHref, whatsappLink } from "@/lib/utils";

export async function generateStaticParams() {
  const { items } = await getPosts({ perPage: 1000 });
  return items.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) return { title: "Article not found", robots: { index: false } };
  const title = post.seoTitle || post.title;
  const description = post.metaDescription || post.excerpt;
  return {
    title,
    description,
    authors: [{ name: post.author.name }],
    alternates: { canonical: post.canonicalUrl || `/blog/${post.slug}` },
    openGraph: {
      type: "article",
      title,
      description,
      publishedTime: post.publishedAt,
      authors: [post.author.name],
      images: post.featuredImage ? [{ url: post.featuredImage.url, alt: post.featuredImage.alt }] : undefined,
    },
    twitter: { card: post.featuredImage ? "summary_large_image" : "summary", title, description },
  };
}

/**
 * Blog article: dark hero (breadcrumb, category, title, author with date and reading time),
 * article with tags, share buttons and "View all blogs", a sticky enquiry form beside it on
 * desktop (below it on phones), then related articles.
 */
export default async function BlogPostPage({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) notFound();
  const [categories, tags, related, settings] = await Promise.all([getCategories(), getTags(), getRelatedPosts(post), getSettings()]);
  const category = categories.find((c) => c.id === post.categoryId);
  const postTags = tags.filter((t) => post.tagIds.includes(t.id));
  const path = `/blog/${post.slug}`;
  const url = absoluteUrl(settings.general.siteUrl, path);
  const crumbs = [{ label: "Home", href: "/" }, { label: "Blog", href: "/blog" }, { label: post.title }];
  const wa = whatsappLink(settings.whatsapp, { path });
  const phone = settings.contact.phone;
  const articleLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.metaDescription || post.excerpt,
    datePublished: post.publishedAt,
    author: { "@type": "Person", name: post.author.name, ...(post.author.role ? { jobTitle: post.author.role } : {}) },
    publisher: { "@type": "Organization", name: settings.general.siteName, url: settings.general.siteUrl },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    image: post.featuredImage?.url,
  };

  const enc = encodeURIComponent;
  const shares = [
    { platform: "facebook" as const, label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`, cls: "hover:bg-[#1877f2]" },
    { platform: "whatsapp" as const, label: "WhatsApp", href: `https://wa.me/?text=${enc(`${post.title} ${url}`)}`, cls: "hover:bg-whatsapp" },
    { platform: "linkedin" as const, label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`, cls: "hover:bg-[#0a66c2]" },
    { platform: "x" as const, label: "X", href: `https://twitter.com/intent/tweet?text=${enc(post.title)}&url=${enc(url)}`, cls: "hover:bg-black" },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(articleLd)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(breadcrumbLd(settings.general.siteUrl, crumbs, post.canonicalUrl || path))} />

      {/* Hero */}
      <header className="relative overflow-hidden bg-dark bg-[radial-gradient(70%_90%_at_100%_0%,color-mix(in_srgb,var(--color-primary)_35%,transparent),transparent_60%)] py-12 text-white md:py-16">
        <div className="container-site max-w-4xl">
          <nav aria-label="Breadcrumb">
            <ol className="flex flex-wrap items-center gap-1 text-sm text-white/70">
              <li><Link href="/" className="hover:text-white">Home</Link></li>
              <li aria-hidden="true"><ChevronRight className="size-3.5" /></li>
              <li><Link href="/blog" className="hover:text-white">Blog</Link></li>
              <li aria-hidden="true"><ChevronRight className="size-3.5" /></li>
              <li aria-current="page" className="line-clamp-1 text-white/90">{post.title}</li>
            </ol>
          </nav>
          {category && (
            <Link href={`/blog/category/${category.slug}`} className="mt-6 inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white ring-1 ring-white/25 hover:bg-white/20">
              {category.name}
            </Link>
          )}
          <h1 className="mt-4 text-[clamp(1.9rem,4.2vw,3rem)] leading-[1.15] !text-white">{post.title}</h1>
          <div className="mt-7 flex items-center gap-3.5">
            <AuthorAvatar name={post.author.name} className="size-12 text-base ring-white/30" />
            <div className="leading-tight">
              <p className="text-xs text-white/60">Written by</p>
              <p className="font-semibold text-white">
                {post.author.name}
                {post.author.role && <span className="font-normal text-white/70"> · {post.author.role}</span>}
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/70">
                <span className="flex items-center gap-1.5"><CalendarDays className="size-4" aria-hidden="true" /><time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time></span>
                <span className="flex items-center gap-1.5"><Clock className="size-4" aria-hidden="true" />{post.readingMinutes} min read</span>
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Article + sidebar */}
      <section className="py-10 md:py-14">
        <div className="container-site grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_340px] xl:gap-14">
          <article className="min-w-0">
            {post.featuredImage && (
              <Image
                src={post.featuredImage.url}
                alt={post.featuredImage.alt || post.title}
                width={post.featuredImage.width ?? 1200}
                height={post.featuredImage.height ?? 630}
                priority
                sizes="(min-width:1024px) 760px, 100vw"
                className="mb-10 h-auto w-full rounded-[var(--radius-card)] shadow-[var(--shadow-card)]"
              />
            )}
            {/* Admin-authored HTML, sanitised on save. */}
            <div className="prose-cms text-[1.05rem] leading-[1.8]" dangerouslySetInnerHTML={{ __html: post.contentHtml }} />

            <footer className="mt-12 space-y-6 border-t border-line pt-8">
              {postTags.length > 0 && (
                <div>
                  <p className="mb-3 text-sm font-semibold text-ink">Tags</p>
                  <ul className="flex flex-wrap gap-2">
                    {postTags.map((t) => (
                      <li key={t.id}>
                        <Link href={`/blog/tag/${t.slug}`} className="rounded-full border border-line px-3 py-1 text-sm text-body hover:border-primary hover:text-primary-dark">#{t.name}</Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex flex-col gap-4 rounded-[var(--radius-card)] bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold text-ink">Share this article</p>
                  <p className="text-sm text-muted">Found it useful? Share it with your network.</p>
                </div>
                <ul className="flex gap-2">
                  {shares.map((s) => (
                    <li key={s.label}>
                      <a
                        href={s.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Share this article on ${s.label}`}
                        title={`Share on ${s.label}`}
                        className={`grid size-11 place-items-center rounded-full border border-line bg-white text-ink transition-colors hover:border-transparent hover:text-white ${s.cls}`}
                      >
                        <BrandIcon platform={s.platform} className="size-[1.1rem]" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
              <Link href="/blog" className="inline-flex items-center gap-2 font-semibold text-primary-dark hover:text-primary">
                <ArrowLeft className="size-4" aria-hidden="true" /> View all blogs
              </Link>
            </footer>
          </article>

          {/* Enquiry: sticky beside the article on desktop, after it on phones */}
          <aside className="lg:sticky lg:top-24" aria-labelledby="blog-enquiry-title">
            <div className="rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-[var(--shadow-card-hover)]">
              <p className="inline-flex rounded-full bg-success/10 px-2.5 py-0.5 text-[0.7rem] font-bold uppercase tracking-wider text-success">Free SEO audit</p>
              <h2 id="blog-enquiry-title" className="mt-2 text-xl leading-snug">Want results like these for your business?</h2>
              <p className="mt-1.5 text-sm text-muted">Share a few details and we&apos;ll send you a personalised audit with quick wins.</p>
              <div className="mt-4">
                <QuickLeadForm sourcePage={`${path} (blog sidebar)`} whatsappHref={wa} responseTime={responseTime(settings.contact)} idPrefix="blog" />
              </div>
              {phone && (
                <a href={telHref(phone)} className="mt-4 flex items-center justify-center gap-2 border-t border-line pt-4 text-sm font-semibold text-primary-dark hover:text-primary">
                  <Phone className="size-4" aria-hidden="true" /> Or call {formatPhone(phone)}
                </a>
              )}
            </div>
          </aside>
        </div>
      </section>

      {related.length > 0 && (
        <section className="bg-surface py-14">
          <div className="container-site">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-dark">Continue reading</p>
            <h2 className="mt-2 mb-8 text-2xl md:text-3xl">Related articles</h2>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {related.map((p) => <RelatedPostCard key={p.id} post={p} category={categories.find((c) => c.id === p.categoryId)} />)}
            </div>
          </div>
        </section>
      )}
    </>
  );
}

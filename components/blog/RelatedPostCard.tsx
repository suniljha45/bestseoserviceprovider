import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Clock } from "lucide-react";
import type { BlogCategory, BlogPost } from "@/lib/content/types";
import { formatDate } from "@/lib/utils";
import { AuthorAvatar } from "./AuthorAvatar";

/** "Continue reading" card: image, category + reading time, title, then author, date and Read more. */
export function RelatedPostCard({ post, category }: { post: BlogPost; category?: BlogCategory }) {
  const href = `/blog/${post.slug}`;
  return (
    <article className="pcard group flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-[var(--shadow-card)]">
      <Link href={href} tabIndex={-1} aria-hidden="true" className="relative block aspect-[16/9] overflow-hidden bg-gradient-to-br from-primary-dark to-primary">
        {post.featuredImage && (
          <Image src={post.featuredImage.url} alt="" fill sizes="(min-width:1024px) 33vw, (min-width:768px) 50vw, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />
        )}
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-3 text-xs">
          {category ? (
            <Link href={`/blog/category/${category.slug}`} className="rounded-full bg-primary-soft px-2.5 py-1 font-semibold text-primary-dark hover:bg-primary hover:text-white">
              {category.name}
            </Link>
          ) : <span />}
          <span className="flex items-center gap-1 text-muted"><Clock className="size-3.5" aria-hidden="true" />{post.readingMinutes} min read</span>
        </div>
        <h3 className="mt-3 line-clamp-2 flex-1 text-lg leading-snug">
          <Link href={href} className="hover:text-primary-dark">{post.title}</Link>
        </h3>
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <AuthorAvatar name={post.author.name} className="size-9 text-xs" />
            <div className="min-w-0 leading-tight">
              <p className="text-[0.7rem] text-muted">Written by</p>
              <p className="truncate text-sm font-semibold text-ink">{post.author.name}</p>
            </div>
          </div>
          <div className="shrink-0 text-right">
            <time dateTime={post.publishedAt} className="block text-[0.7rem] text-muted">{formatDate(post.publishedAt)}</time>
            <Link href={href} className="inline-flex items-center gap-1 text-sm font-semibold text-accent transition-all group-hover:gap-2">
              Read more<span className="sr-only">: {post.title}</span> <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}

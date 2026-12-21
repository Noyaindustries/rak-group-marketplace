import { BlogClient } from '@/components/BlogClient';
import { readDb } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function BlogPage() {
  const db = await readDb();
  const published = db.blogPosts.filter((p) => p.status === 'Publié');
  return <BlogClient posts={published} products={db.products} />;
}

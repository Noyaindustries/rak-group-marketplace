import { NextResponse } from 'next/server';
import {
  deleteUploadedAsset,
  isBlobConfigured,
  listUploadedAssets,
  uploadImageAsset,
  type UploadFolder,
  type UploadTarget,
} from '@/lib/storage';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawFolder = searchParams.get('folder');
  const folder: UploadFolder | undefined =
    rawFolder === 'categories'
      ? 'categories'
      : rawFolder === 'products'
        ? 'products'
        : rawFolder === 'branding'
          ? 'branding'
          : rawFolder === 'brands'
            ? 'brands'
            : undefined;

  const items = await listUploadedAssets(folder);
  return NextResponse.json({
    blobConfigured: isBlobConfigured(),
    items,
  });
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Aucun fichier image reçu.' }, { status: 400 });
    }

    const rawFolder = formData.get('folder');
    const folder: UploadFolder =
      rawFolder === 'categories'
        ? 'categories'
        : rawFolder === 'branding'
          ? 'branding'
          : rawFolder === 'brands'
            ? 'brands'
            : 'products';

    const rawTarget = formData.get('target');
    const target: UploadTarget =
      rawTarget === 'blob' || rawTarget === 'local' ? rawTarget : 'auto';

    const arrayBuf = await file.arrayBuffer();
    const asset = await uploadImageAsset({
      buffer: Buffer.from(arrayBuf),
      filename: file.name || 'image.png',
      contentType: file.type || 'image/png',
      folder,
      target,
    });

    return NextResponse.json(
      {
        asset,
        blobConfigured: isBlobConfigured(),
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur lors du téléversement.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    let url = searchParams.get('url') ?? '';
    if (!url) {
      const body = (await request.json().catch(() => ({}))) as { url?: string };
      url = body.url ?? '';
    }
    if (!url) {
      return NextResponse.json({ error: 'URL manquante.' }, { status: 400 });
    }
    const deleted = await deleteUploadedAsset(url);
    if (!deleted) {
      return NextResponse.json({ error: 'Fichier introuvable.' }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Suppression impossible.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

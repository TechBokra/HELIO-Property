import { useCallback, useState } from 'react';
import { useToast } from '../components/shared/ToastContext';
import { uploadFile } from '../services/upload';
import { validatePropertyMediaFiles } from '../utils/propertyFormShared';

interface GalleryEntry {
    url: string;
    file?: File;
}

/**
 * Main image + gallery state for the shared property form (admin/partner and public owner form).
 * Keeps each new file next to its preview so removing a preview also drops its file.
 */
export const usePropertyMedia = (language: 'ar' | 'en') => {
    const { showToast } = useToast();
    const [mainImage, setMainImage] = useState('');
    const [mainImageFile, setMainImageFile] = useState<File | null>(null);
    const [gallery, setGallery] = useState<GalleryEntry[]>([]);

    const setInitialMedia = useCallback((main: string, galleryUrls: string[] = []) => {
        setMainImage(main || '');
        setMainImageFile(null);
        setGallery(galleryUrls.filter(Boolean).map((url) => ({ url })));
    }, []);

    const handleMainImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const validation = validatePropertyMediaFiles([file], 0, language);
        if (!validation.valid) {
            showToast(validation.error || 'Invalid image.', 'error');
            return;
        }
        setMainImageFile(file);
        setMainImage(URL.createObjectURL(file));
    };

    const handleGalleryImagesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files ? Array.from(e.target.files) : [];
        if (files.length === 0) return;
        const validation = validatePropertyMediaFiles(files, gallery.length, language);
        if (!validation.valid) {
            showToast(validation.error || 'Invalid images.', 'error');
            return;
        }
        setGallery((prev) => [...prev, ...files.map((file) => ({ url: URL.createObjectURL(file), file }))]);
    };

    const removeGalleryImage = (index: number) => {
        setGallery((prev) => prev.filter((_, i) => i !== index));
    };

    /** Uploads new files and returns the final URLs (existing URLs are kept as they are). */
    const uploadMedia = async (): Promise<{ mainImage: string; gallery: string[] }> => {
        const finalMain = mainImageFile ? await uploadFile(mainImageFile) : mainImage;
        const finalGallery = await Promise.all(gallery.map((entry) => (entry.file ? uploadFile(entry.file) : Promise.resolve(entry.url))));
        return {
            mainImage: finalMain && !finalMain.startsWith('blob:') ? finalMain : '',
            gallery: finalGallery.filter((url) => url && !url.startsWith('blob:')),
        };
    };

    const resetMedia = () => setInitialMedia('', []);

    return {
        mainImage,
        galleryImages: gallery.map((entry) => entry.url),
        hasMainImage: Boolean(mainImage),
        handleMainImageChange,
        handleGalleryImagesChange,
        removeGalleryImage,
        setInitialMedia,
        uploadMedia,
        resetMedia,
    };
};

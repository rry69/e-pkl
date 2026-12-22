import {
    FileUploader,
    type FileUploadSummary,
} from '@/components/file-uploader';

export type JournalPhotoUploadSummary = FileUploadSummary;

const MAX_PHOTOS = 3;
const MAX_BYTES = 5 * 1024 * 1024;

type Props = {
    onChange: (summary: JournalPhotoUploadSummary) => void;
    disabled?: boolean;
};

const isValidPhoto = (file: File): boolean =>
    (['image/jpeg', 'image/png'].includes(file.type) ||
        /\.(jpe?g|png)$/i.test(file.name)) &&
    file.size <= MAX_BYTES;

export function JournalPhotoUploader({ onChange, disabled = false }: Props) {
    return (
        <FileUploader
            id="journal-photos"
            endpoint="/journals/photos"
            fieldName="photo"
            accept="image/jpeg,image/png"
            maxFiles={MAX_PHOTOS}
            validateFile={isValidPhoto}
            invalidMessage="Format harus JPG/JPEG/PNG dan ukuran maksimal 5 MB."
            onChange={onChange}
            disabled={disabled}
            itemLabel="foto"
            fieldLabel="Foto (opsional)"
            pickLabel="Pilih foto"
            addLabel="Tambah foto"
            fullLabel="Batas 3 foto tercapai"
            listLabel="Daftar foto jurnal"
        />
    );
}

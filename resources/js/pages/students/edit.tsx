import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, UserCheck } from 'lucide-react';
import {
    StudentForm,
    type OptionItem,
    type StudentDetail,
} from '@/components/student-form';
import { Button } from '@/components/ui/button';

type Props = {
    student: StudentDetail;
    academicYears: OptionItem[];
    classrooms: OptionItem[];
    majors: OptionItem[];
};

export default function StudentsEdit({
    student,
    academicYears,
    classrooms,
    majors,
}: Props) {
    return (
        <>
            <Head title={`Ubah Peserta - ${student.name}`} />

            <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex items-center gap-3">
                    <Button asChild variant="ghost" size="icon">
                        <Link href="/students">
                            <ArrowLeft className="size-4" />
                        </Link>
                    </Button>
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">
                            Ubah Peserta PKL
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Perubahan nama dan NISN otomatis memperbarui akun
                            login siswa.
                        </p>
                    </div>
                </div>

                <div className="space-y-6 rounded-xl border border-border bg-card p-6 shadow-xs">
                    <div className="flex items-center gap-2 border-b border-border pb-4">
                        <UserCheck className="size-5 text-primary" />
                        <div>
                            <h2 className="text-lg font-semibold">
                                Informasi Pribadi & Akun
                            </h2>
                            <p className="text-xs text-muted-foreground">
                                Mengubah NISN akan memperbarui username login
                                siswa.
                            </p>
                        </div>
                    </div>

                    <StudentForm
                        student={student}
                        academicYears={academicYears}
                        classrooms={classrooms}
                        majors={majors}
                    />
                </div>
            </div>
        </>
    );
}

StudentsEdit.layout = {
    breadcrumbs: [
        {
            title: 'Peserta PKL',
            href: '/students',
        },
        {
            title: 'Ubah Peserta',
            href: '#',
        },
    ],
};

import { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import {
    Plus,
    Pencil,
    KeyRound,
    Search,
    GraduationCap,
    School,
    Calendar,
    Users,
    FileSpreadsheet,
    Eye,
} from 'lucide-react';
import { HoldButton } from '@/components/kokonutui/hold-button';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { GeneratedPasswordBanner } from '@/components/kokonutui/generated-password-banner';
import { AccountDetailDialog, type AccountDetailData } from '@/components/kokonutui/account-detail-dialog';
import { CreateStudentDialog } from '@/components/kokonutui/create-student-dialog';
import { ImportStudentsDialog, type ImportResult } from '@/components/kokonutui/import-students-dialog';
import { StudentForm, type StudentDetail } from '@/components/student-form';
import { Button } from '@/components/ui/button';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

export type StudentItem = {
    id: number;
    name: string;
    nisn: string;
    nis: string | null;
    gender: 'L' | 'P';
    phone: string | null;
    academic_year: { id: number; name: string; is_active: boolean };
    classroom: { id: number; name: string };
    major: { id: number; name: string };
    user: { id: number; username: string; email?: string | null; is_active: boolean; must_change_password?: boolean } | null;
};

type PaginatedData<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    links: { url: string | null; label: string; active: boolean }[];
};

type OptionItem = {
    id: number;
    name: string;
    is_active?: boolean;
};

type Props = {
    students: PaginatedData<StudentItem>;
    filters: {
        search: string;
        academic_year_id: string;
        classroom_id: string;
        major_id: string;
    };
    academicYears: OptionItem[];
    classrooms: OptionItem[];
    majors: OptionItem[];
    defaultAcademicYearId?: number;
    importResult?: ImportResult | null;
    can: {
        manage: boolean;
    };
};

export default function StudentsIndex({
    students,
    filters,
    academicYears,
    classrooms,
    majors,
    defaultAcademicYearId,
    importResult,
    can,
}: Props) {
    const [search, setSearch] = useState(filters.search || '');
    const [academicYearId, setAcademicYearId] = useState(filters.academic_year_id || 'all');
    const [classroomId, setClassroomId] = useState(filters.classroom_id || 'all');
    const [majorId, setMajorId] = useState(filters.major_id || 'all');
    const [selectedAccount, setSelectedAccount] = useState<AccountDetailData | null>(null);
    const [accountDialogOpen, setAccountDialogOpen] = useState(false);
    const [createDialogOpen, setCreateDialogOpen] = useState(false);
    const [importDialogOpen, setImportDialogOpen] = useState(false);
    const [editingStudent, setEditingStudent] = useState<StudentDetail | null>(null);

    const handleShowAccount = (item: StudentItem) => {
        setSelectedAccount({
            name: item.name,
            username: item.user?.username ?? item.nisn,
            email: item.user?.email ?? null,
            role: 'Peserta PKL',
            is_active: item.user?.is_active ?? true,
            must_change_password: item.user?.must_change_password ?? false,
            nisn: item.nisn,
            nis: item.nis,
            gender: item.gender,
            phone: item.phone,
            classroom: item.classroom?.name,
            major: item.major?.name,
            academic_year: item.academic_year?.name,
        });
        setAccountDialogOpen(true);
    };

    const handleFilterChange = (params: {
        search?: string;
        academic_year_id?: string;
        classroom_id?: string;
        major_id?: string;
    }) => {
        const query: Record<string, string> = {};

        const s = params.search !== undefined ? params.search : search;
        if (s) query.search = s;

        const ay = params.academic_year_id !== undefined ? params.academic_year_id : academicYearId;
        if (ay && ay !== 'all') query.academic_year_id = ay;

        const cr = params.classroom_id !== undefined ? params.classroom_id : classroomId;
        if (cr && cr !== 'all') query.classroom_id = cr;

        const mj = params.major_id !== undefined ? params.major_id : majorId;
        if (mj && mj !== 'all') query.major_id = mj;

        router.get('/students', query, { preserveState: true, replace: true });
    };

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        handleFilterChange({ search });
    };

    const handleDelete = (student: StudentItem) => {
        router.delete(`/students/${student.id}`);
    };

    const handleResetPassword = (student: StudentItem) => {
        router.post(`/students/${student.id}/reset-password`);
    };

    return (
        <>
            <Head title="Data Peserta PKL" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <GeneratedPasswordBanner />

                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Data Peserta PKL</h1>
                        <p className="text-sm text-muted-foreground">
                            Kelola data siswa magang, status akun login, dan pembagian kelas.
                        </p>
                    </div>

                    {can.manage && (
                        <div className="flex items-center gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                className="gap-2 shadow-sm"
                                onClick={() => setImportDialogOpen(true)}
                            >
                                <FileSpreadsheet className="size-4" />
                                Import Excel
                            </Button>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        type="button"
                                        onClick={() => setCreateDialogOpen(true)}
                                        size="icon"
                                        aria-label="Tambah Peserta"
                                        className="shadow-sm"
                                    >
                                        <Plus className="size-4" />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>Tambah Peserta</TooltipContent>
                            </Tooltip>
                        </div>
                    )}
                </div>

                {/* Filters card */}
                <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4 shadow-xs">
                    <form onSubmit={handleSearchSubmit} className="flex min-w-[240px] flex-1 items-center gap-2">
                        <div className="relative w-full">
                            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                placeholder="Cari nama, NISN, atau NIS..."
                                className="pl-9"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                        <Button type="submit" variant="secondary" size="sm">
                            Cari
                        </Button>
                    </form>

                    <div className="flex flex-wrap items-center gap-2">
                        <Select
                            value={academicYearId}
                            onValueChange={(val) => {
                                setAcademicYearId(val);
                                handleFilterChange({ academic_year_id: val });
                            }}
                        >
                            <SelectTrigger className="w-[160px]">
                                <SelectValue placeholder="Tahun Ajaran" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Semua T.A.</SelectItem>
                                {academicYears.map((ay) => (
                                    <SelectItem key={ay.id} value={String(ay.id)}>
                                        {ay.name} {ay.is_active ? '★' : ''}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Select
                            value={classroomId}
                            onValueChange={(val) => {
                                setClassroomId(val);
                                handleFilterChange({ classroom_id: val });
                            }}
                        >
                            <SelectTrigger className="w-[150px]">
                                <SelectValue placeholder="Kelas" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Semua Kelas</SelectItem>
                                {classrooms.map((c) => (
                                    <SelectItem key={c.id} value={String(c.id)}>
                                        {c.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Select
                            value={majorId}
                            onValueChange={(val) => {
                                setMajorId(val);
                                handleFilterChange({ major_id: val });
                            }}
                        >
                            <SelectTrigger className="w-[180px]">
                                <SelectValue placeholder="Jurusan" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Semua Jurusan</SelectItem>
                                {majors.map((m) => (
                                    <SelectItem key={m.id} value={String(m.id)}>
                                        {m.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                {/* Table */}
                <div className="rounded-xl border bg-card shadow-xs overflow-hidden">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Peserta</TableHead>
                                <TableHead>NISN / NIS</TableHead>
                                <TableHead>Kelas & Jurusan</TableHead>
                                <TableHead>Tahun Ajaran</TableHead>
                                <TableHead>Status Akun</TableHead>
                                <TableHead className="text-right">Aksi</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {students.data.length === 0 ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={6}
                                        className="h-32 text-center text-muted-foreground"
                                    >
                                        <div className="flex flex-col items-center justify-center gap-1">
                                            <Users className="size-8 text-muted-foreground/50" />
                                            <span>Tidak ada data peserta yang cocok.</span>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : (
                                students.data.map((item) => {
                                    const userActive = item.user?.is_active ?? true;
                                    return (
                                        <TableRow key={item.id} className="transition-colors hover:bg-muted/50">
                                            <TableCell>
                                                <div className="font-semibold text-foreground">
                                                    {item.name}
                                                </div>
                                                <div className="text-xs text-muted-foreground">
                                                    {item.gender === 'L' ? 'Laki-laki' : 'Perempuan'}
                                                    {item.phone ? ` • ${item.phone}` : ''}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="font-mono text-sm font-medium">
                                                    {item.nisn}
                                                </div>
                                                {item.nis && (
                                                    <div className="text-xs text-muted-foreground font-mono">
                                                        NIS: {item.nis}
                                                    </div>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-1.5 text-sm font-medium">
                                                    <School className="size-3.5 text-muted-foreground" />
                                                    <span>{item.classroom?.name}</span>
                                                </div>
                                                <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5">
                                                    <GraduationCap className="size-3.5" />
                                                    <span>{item.major?.name}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                                    <Calendar className="size-3.5" />
                                                    <span>{item.academic_year?.name}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <StatusBadge
                                                    status={userActive ? 'active' : 'inactive'}
                                                    label={userActive ? 'Aktif' : 'Nonaktif'}
                                                    showDot={false}
                                                />
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => handleShowAccount(item)}
                                                        title="Lihat Detail Akun"
                                                        className="size-8 text-sky-600 hover:text-sky-700 hover:bg-sky-500/10"
                                                    >
                                                        <Eye className="size-4" />
                                                    </Button>

                                                    {can.manage && (
                                                        <>
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                onClick={() => handleResetPassword(item)}
                                                                title="Reset Password Akun"
                                                                className="size-8 text-amber-600 hover:text-amber-700 hover:bg-amber-500/10"
                                                            >
                                                                <KeyRound className="size-4" />
                                                            </Button>

                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                title="Ubah Data"
                                                                className="size-8"
                                                                onClick={() =>
                                                                    setEditingStudent({
                                                                        id: item.id,
                                                                        name: item.name,
                                                                        nisn: item.nisn,
                                                                        nis: item.nis,
                                                                        gender: item.gender,
                                                                        phone: item.phone,
                                                                        academic_year_id: item.academic_year.id,
                                                                        classroom_id: item.classroom.id,
                                                                        major_id: item.major.id,
                                                                        is_active: item.user?.is_active ?? true,
                                                                    })
                                                                }
                                                            >
                                                                <Pencil className="size-4" />
                                                            </Button>

                                                            <HoldButton
                                                                size="sm"
                                                                variant="red"
                                                                holdingLabel="..."
                                                                completeLabel="Dihapus"
                                                                onHoldComplete={() => handleDelete(item)}
                                                            >
                                                                Hapus
                                                            </HoldButton>
                                                        </>
                                                    )}
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>
                </div>

                {/* Pagination */}
                {students.last_page > 1 && (
                    <div className="flex items-center justify-between border-t pt-4">
                        <div className="text-sm text-muted-foreground">
                            Menampilkan {students.data.length} dari {students.total} peserta
                        </div>
                        <div className="flex items-center gap-1">
                            {students.links.map((link, idx) => (
                                <Button
                                    key={idx}
                                    variant={link.active ? 'default' : 'outline'}
                                    size="sm"
                                    disabled={!link.url}
                                    onClick={() => link.url && router.get(link.url, {}, { preserveState: true })}
                                    dangerouslySetInnerHTML={{ __html: link.label }}
                                />
                            ))}
                        </div>
                    </div>
                )}
                {/* Account Detail Dialog */}
                <AccountDetailDialog
                    open={accountDialogOpen}
                    onOpenChange={setAccountDialogOpen}
                    account={selectedAccount}
                />

                {/* Import Students Dialog */}
                <ImportStudentsDialog
                    open={importDialogOpen}
                    onOpenChange={setImportDialogOpen}
                    academicYears={academicYears}
                    classrooms={classrooms}
                    majors={majors}
                    defaultAcademicYearId={defaultAcademicYearId}
                    importResult={importResult}
                />

                {/* Create Student Dialog */}
                <CreateStudentDialog
                    open={createDialogOpen}
                    onOpenChange={setCreateDialogOpen}
                    academicYears={academicYears}
                    classrooms={classrooms}
                    majors={majors}
                    defaultAcademicYearId={defaultAcademicYearId}
                />

                <Dialog
                    open={editingStudent !== null}
                    onOpenChange={(open) => !open && setEditingStudent(null)}
                >
                    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                        <DialogHeader>
                            <DialogTitle>Ubah peserta</DialogTitle>
                            <DialogDescription>
                                Perubahan nama dan NISN otomatis memperbarui akun login siswa.
                            </DialogDescription>
                        </DialogHeader>
                        {editingStudent && (
                            <StudentForm
                                key={editingStudent.id}
                                student={editingStudent}
                                academicYears={academicYears}
                                classrooms={classrooms}
                                majors={majors}
                                onSuccess={() => setEditingStudent(null)}
                                onCancel={() => setEditingStudent(null)}
                            />
                        )}
                    </DialogContent>
                </Dialog>
            </div>
        </>
    );
}

StudentsIndex.layout = {
    breadcrumbs: [
        {
            title: 'Peserta PKL',
            href: '/students',
        },
    ],
};

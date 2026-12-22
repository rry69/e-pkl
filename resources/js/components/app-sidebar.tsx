import { Link, usePage } from '@inertiajs/react';
import { useEffect } from 'react';
import {
    CalendarCheck,
    GraduationCap,
    Page,
    ShieldCheck,
    StatsReport,
    Suitcase,
    ViewGrid,
} from 'iconoir-react';
import AppLogo from '@/components/app-logo';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from '@/components/ui/sidebar';
import { usePermissions } from '@/hooks/use-permissions';
import { dashboard } from '@/routes';
import type { SidebarNavItem, NavSubItem } from '@/types';

export function AppSidebar() {
    const { can, isStudent, roleName } = usePermissions();
    const { url } = usePage();
    const { setOpenMobile } = useSidebar();

    // Close the off-canvas drawer after any navigation.
    useEffect(() => {
        setOpenMobile(false);
    }, [url, setOpenMobile]);

    const academicItems: NavSubItem[] = [
        ...(can('academic_years.view')
            ? [
                  {
                      title: 'Tahun Ajaran',
                      href: '/academic-years',
                  },
              ]
            : []),
        ...(can('majors.view') || can('majors.manage')
            ? [
                  {
                      title: 'Master Jurusan',
                      href: '/majors',
                  },
              ]
            : []),
        ...(can('classes.view') || can('classes.manage')
            ? [
                  {
                      title: 'Master Kelas',
                      href: '/classrooms',
                  },
              ]
            : []),
    ];

    const pklItems: NavSubItem[] = [
        ...(can('places.view') || can('places.manage')
            ? [
                  {
                      title: 'Tempat Magang',
                      href: '/places',
                  },
              ]
            : []),
        ...(can('students.view')
            ? [
                  {
                      title: 'Peserta PKL',
                      href: '/students',
                  },
              ]
            : []),
        ...(can('placements.view') || can('placements.approve')
            ? [
                  {
                      title: 'Penempatan PKL',
                      href: '/placements',
                  },
              ]
            : []),
    ];

    const activityItems: NavSubItem[] = [
        ...(can('attendance.check') && isStudent
            ? [
                  {
                      title: 'Absensi Saya',
                      href: '/attendance',
                  },
              ]
            : []),
        ...(can('attendance.view') || can('attendance.decide')
            ? [
                  {
                      title: 'Review Absensi',
                      href: '/attendance/review',
                  },
              ]
            : []),
        ...(can('journals.write') && isStudent
            ? [
                  {
                      title: 'Jurnal Kegiatan',
                      href: '/journals',
                  },
              ]
            : []),
        ...((can('journals.review') || can('journals.comment')) &&
        (roleName === 'guru' || roleName === 'pembimbing_lapangan')
            ? [
                  {
                      title: 'Review Jurnal',
                      href: '/journals/review',
                  },
              ]
            : []),
        ...(can('assessments.manage') ||
        can('assessments.field') ||
        can('assessments.school')
            ? [
                  {
                      title: 'Penilaian PKL',
                      href: '/assessments',
                  },
              ]
            : []),
        ...(can('monitoring.view')
            ? [
                  {
                      title: 'Monitoring Harian',
                      href: '/monitoring',
                  },
              ]
            : []),
    ];

    const accessItems: NavSubItem[] = [
        ...(can('users.view')
            ? [
                  {
                      title: 'Pengguna',
                      href: '/users',
                  },
              ]
            : []),
        ...(can('roles.view')
            ? [
                  {
                      title: 'Peran & Hak Akses',
                      href: '/roles',
                  },
              ]
            : []),
        ...(can('audit_logs.view')
            ? [
                  {
                      title: 'Log Aktivitas',
                      href: '/audit-logs',
                  },
              ]
            : []),
    ];

    const isStudentOnly =
        can('placements.apply') &&
        !can('placements.view') &&
        !can('placements.approve');

    const mainNavItems: SidebarNavItem[] = [
        {
            title: 'Dashboard',
            href: dashboard(),
            icon: ViewGrid,
        },
        ...(can('reports.view') || can('exports.view')
            ? [
                  {
                      title: 'Laporan & Ekspor',
                      href: '/reports',
                      icon: StatsReport,
                  },
              ]
            : []),
        ...(can('documents.view')
            ? [
                  {
                      title: 'Dokumen PKL',
                      href: '/documents',
                      icon: Page,
                  },
              ]
            : []),
        ...(activityItems.length > 0
            ? [
                  {
                      title: 'Aktivitas PKL',
                      icon: CalendarCheck,
                      items: activityItems,
                  },
              ]
            : []),
        ...(academicItems.length > 0
            ? [
                  {
                      title: 'Data Akademik',
                      icon: GraduationCap,
                      items: academicItems,
                  },
              ]
            : []),
        ...(pklItems.length > 0
            ? [
                  {
                      title: 'Program PKL',
                      icon: Suitcase,
                      items: pklItems,
                  },
              ]
            : isStudentOnly
              ? [
                    {
                        title: 'Penempatan Saya',
                        href: '/my-placement',
                        icon: Suitcase,
                    },
                ]
              : []),
        ...(accessItems.length > 0
            ? [
                  {
                      title: 'Akses & Pengguna',
                      icon: ShieldCheck,
                      items: accessItems,
                  },
              ]
            : []),
    ];

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link
                                href={dashboard()}
                                prefetch
                                onClick={() => setOpenMobile(false)}
                            >
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <NavMain items={mainNavItems} />
            </SidebarContent>

            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}

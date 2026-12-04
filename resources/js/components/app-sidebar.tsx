import { Link } from '@inertiajs/react';
import {
    LayoutGrid,
    ShieldCheck,
    Users,
    CalendarDays,
    GraduationCap,
    School,
    BookOpen,
    Building2,
    BriefcaseBusiness,
} from 'lucide-react';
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
} from '@/components/ui/sidebar';
import { usePermissions } from '@/hooks/use-permissions';
import { dashboard } from '@/routes';
import type { NavItem } from '@/types';

export function AppSidebar() {
    const { can } = usePermissions();

    const mainNavItems: NavItem[] = [
        {
            title: 'Dashboard',
            href: dashboard(),
            icon: LayoutGrid,
        },
        ...(can('academic_years.view')
            ? [
                  {
                      title: 'Tahun Ajaran',
                      href: '/academic-years',
                      icon: CalendarDays,
                  },
              ]
            : []),
        ...(can('students.view')
            ? [
                  {
                      title: 'Peserta PKL',
                      href: '/students',
                      icon: GraduationCap,
                  },
              ]
            : []),
        ...(can('classes.manage')
            ? [
                  {
                      title: 'Master Kelas',
                      href: '/classrooms',
                      icon: School,
                  },
              ]
            : []),
        ...(can('majors.manage')
            ? [
                  {
                      title: 'Master Jurusan',
                      href: '/majors',
                      icon: BookOpen,
                  },
              ]
            : []),
        ...(can('places.view') || can('places.manage')
            ? [
                  {
                      title: 'Tempat Magang',
                      href: '/places',
                      icon: Building2,
                  },
              ]
              : []),
        ...(can('placements.view') || can('placements.approve')
            ? [
                  {
                      title: 'Penempatan PKL',
                      href: '/placements',
                      icon: BriefcaseBusiness,
                  },
              ]
            : can('placements.apply')
                ? [
                      {
                          title: 'Penempatan Saya',
                          href: '/my-placement',
                          icon: BriefcaseBusiness,
                      },
                  ]
                : []),
        ...(can('users.view')
            ? [
                  {
                      title: 'Pengguna',
                      href: '/users',
                      icon: Users,
                  },
              ]
            : []),
        ...(can('roles.view')
            ? [
                  {
                      title: 'Peran & Hak Akses',
                      href: '/roles',
                      icon: ShieldCheck,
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
                            <Link href={dashboard()} prefetch>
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

import { usePage } from '@inertiajs/react';
import { ProfileMenu } from '@/components/profile-menu';
import {
    SidebarMenu,
    SidebarMenuItem,
    useSidebar,
} from '@/components/ui/sidebar';

export function NavUser() {
    const { auth } = usePage().props;
    const { state } = useSidebar();

    if (!auth.user) {
        return null;
    }

    const collapsed = state === 'collapsed';

    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <ProfileMenu
                    compact
                    openSettingsInModal
                    placement="top-start"
                    triggerClassName={collapsed ? 'size-8' : 'w-full justify-start'}
                    user={auth.user}
                />
            </SidebarMenuItem>
        </SidebarMenu>
    );
}

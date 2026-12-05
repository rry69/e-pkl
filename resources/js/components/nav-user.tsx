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
                    compact={collapsed}
                    openSettingsInModal
                    placement="top-start"
                    user={auth.user}
                />
            </SidebarMenuItem>
        </SidebarMenu>
    );
}

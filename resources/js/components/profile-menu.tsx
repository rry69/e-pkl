import { router } from '@inertiajs/react';
import { useState } from 'react';
import { Settings } from 'lucide-react';
import ProfileDropdown from '@/components/kokonutui/profile-dropdown';
import { ProfileSettingsDialog } from '@/components/profile-settings-dialog';
import type {
    ProfileDropdownPlacement,
    ProfileMenuItem,
} from '@/components/kokonutui/profile-dropdown';
import { useAppearance } from '@/hooks/use-appearance';
import { useInitials } from '@/hooks/use-initials';
import { useMobileNavigation } from '@/hooks/use-mobile-navigation';
import { logout } from '@/routes';
import { edit } from '@/routes/profile';
import type { User } from '@/types';

type Props = {
    user: User;
    compact?: boolean;
    placement?: ProfileDropdownPlacement;
    triggerClassName?: string;
    className?: string;
    openSettingsInModal?: boolean;
};

export function ProfileMenu({
    user,
    compact,
    placement,
    triggerClassName,
    className,
    openSettingsInModal = placement === 'top-start',
}: Props) {
    const [settingsOpen, setSettingsOpen] = useState(false);
    const { appearance, updateAppearance } = useAppearance();
    const getInitials = useInitials();
    const cleanup = useMobileNavigation();

    const items: ProfileMenuItem[] = [
        {
            label: 'Settings',
            icon: <Settings className="size-4" />,
            onSelect: () => {
                if (openSettingsInModal) {
                    cleanup();
                    setSettingsOpen(true);
                } else {
                    router.visit(edit());
                }
            },
        },
    ];

    return (
        <>
            <ProfileDropdown
                accounts={[
                    {
                        id: String(user.id),
                        name: user.name,
                        email: user.email ?? user.username,
                        subtitle: user.role?.label,
                        initials: getInitials(user.name),
                    },
                ]}
                className={className}
                compact={compact}
                defaultAccountId={String(user.id)}
                items={items}
                onSignOut={() => {
                    cleanup();
                    router.flushAll();
                    router.visit(logout());
                }}
                onThemeChange={updateAppearance}
                placement={placement}
                theme={appearance}
                triggerClassName={triggerClassName}
            />
            {openSettingsInModal && (
                <ProfileSettingsDialog
                    open={settingsOpen}
                    onOpenChange={setSettingsOpen}
                    user={user}
                />
            )}
        </>
    );
}

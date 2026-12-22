import { router } from '@inertiajs/react';
import { useState } from 'react';
import { Camera, Settings } from 'iconoir-react';
import { ChangeProfilePhoto } from '@/components/change-profile-photo';
import ProfileDropdown from '@/components/kokonutui/profile-dropdown';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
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
    const [photoOpen, setPhotoOpen] = useState(false);
    const { appearance, updateAppearance } = useAppearance();
    const getInitials = useInitials();
    const cleanup = useMobileNavigation();

    const items: ProfileMenuItem[] = [
        {
            label: 'Ganti foto profil',
            icon: <Camera className="size-4" />,
            onSelect: () => {
                cleanup();
                setPhotoOpen(true);
            },
        },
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
                        avatarUrl: user.avatar ?? undefined,
                        avatarSeed: user.avatar_seed ?? undefined,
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
            <Dialog onOpenChange={setPhotoOpen} open={photoOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Ganti foto profil</DialogTitle>
                        <DialogDescription>
                            Pilih avatar generated atau unggah fotomu sendiri.
                        </DialogDescription>
                    </DialogHeader>
                    <ChangeProfilePhoto user={user} />
                </DialogContent>
            </Dialog>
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

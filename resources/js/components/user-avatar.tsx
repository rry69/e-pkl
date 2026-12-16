import { MorphingFace } from '@/components/kokonutui/avatar-picker';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useInitials } from '@/hooks/use-initials';
import { cn } from '@/lib/utils';
import type { User } from '@/types';

/**
 * The user's avatar: uploaded photo first, then the generated face for
 * `avatar_seed`, then their initials.
 */
export function UserAvatar({
    user,
    className,
    photoOnly = false,
}: {
    user: Pick<User, 'name' | 'avatar' | 'avatar_seed'>;
    className?: string;
    /** Uploaded photo or initials only — no generated face (table rows). */
    photoOnly?: boolean;
}) {
    const getInitials = useInitials();
    const hasPhoto = Boolean(user.avatar);
    const hasSeed = Boolean(user.avatar_seed) && !photoOnly;

    return (
        <Avatar
            className={cn(
                'h-8 w-8 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-700',
                className,
            )}
        >
            {hasPhoto && <AvatarImage src={user.avatar || undefined} alt="" />}
            {hasSeed && !hasPhoto && user.avatar_seed && (
                <span
                    aria-hidden="true"
                    className="absolute inset-0 overflow-hidden rounded-full"
                >
                    <MorphingFace morph={false} seed={user.avatar_seed} />
                </span>
            )}
            {!hasSeed && (
                <AvatarFallback className="rounded-full bg-neutral-200 text-black dark:bg-neutral-700 dark:text-white">
                    {getInitials(user.name)}
                </AvatarFallback>
            )}
        </Avatar>
    );
}

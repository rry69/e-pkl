import { router as inertiaRouter, useForm, usePage } from '@inertiajs/react';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { ChangeProfilePhoto } from '@/components/change-profile-photo';
import InputError from '@/components/input-error';
import { Input } from '@/components/ui/input';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import type { User } from '@/types';
import { StackPanel, type StackPage } from '@/components/kokonutui/stack-panel';
import ManagePasskeys from '@/components/manage-passkeys';
import ManageTwoFactor from '@/components/manage-two-factor';
import { Label } from '@/components/ui/label';
import { Form as InertiaForm } from '@inertiajs/react';
import SecurityController from '@/actions/App/Http/Controllers/Settings/SecurityController';
import PasswordInput from '@/components/password-input';
import { SmoothSwitch } from '@/components/kokonutui/smooth-switch';

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    user?: User;
};

export function ProfileSettingsDialog({
    open,
    onOpenChange,
    user: propUser,
}: Props) {
    const page = usePage();
    const pageUser = page.props.auth.user;
    const user = propUser ?? pageUser;
    const canAdmin =
        user?.permissions.includes('academic_years.manage') ?? false;
    const securityProps = page.props.profileSettings?.security;
    const adminSettings = page.props.profileSettings?.admin?.settings;
    const form = useForm({
        name: user?.name ?? '',
        email: user?.email ?? '',
    });

    useEffect(() => {
        if (open && user) {
            form.setData({ name: user.name, email: user.email ?? '' });
            form.clearErrors();
        }
    }, [open, user]);

    if (!user) return null;

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        form.patch(ProfileController.update.url(), {
            preserveScroll: true,
        });
    };

    const pages: Record<string, StackPage> = {
        settings: {
            title: 'Pengaturan',
            sections: [
                {
                    rows: [
                        {
                            id: 'profile',
                            label: 'Profil',
                            detail: user.name,
                            to: 'profile',
                        },
                        ...(user.permissions.includes('security.two_factor')
                            ? [
                                  {
                                      id: 'security',
                                      label: 'Keamanan',
                                      to: 'security',
                                  },
                              ]
                            : []),
                        ...(canAdmin
                            ? [{ id: 'admin', label: 'Admin', to: 'admin' }]
                            : []),
                    ],
                },
            ],
        },
        profile: {
            title: 'Profil',
            sections: [],
            content: (
                <form className="w-full space-y-4 py-2" onSubmit={submit}>
                    <ChangeProfilePhoto user={user} />
                    <div className="grid gap-2">
                        <Label htmlFor="profile-dialog-name">Nama</Label>
                        <Input
                            id="profile-dialog-name"
                            autoComplete="name"
                            value={form.data.name}
                            onChange={(event) =>
                                form.setData('name', event.target.value)
                            }
                            required
                        />
                        <InputError message={form.errors.name} />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="profile-dialog-username">
                            Nama pengguna
                        </Label>
                        <Input
                            id="profile-dialog-username"
                            value={user.username}
                            disabled
                        />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="profile-dialog-email">
                            Email (opsional)
                        </Label>
                        <Input
                            id="profile-dialog-email"
                            type="email"
                            autoComplete="email"
                            value={form.data.email}
                            onChange={(event) =>
                                form.setData('email', event.target.value)
                            }
                        />
                        <InputError message={form.errors.email} />
                    </div>
                    <Button disabled={form.processing}>Simpan</Button>
                </form>
            ),
        },
        ...(user.permissions.includes('security.two_factor')
            ? {
                  security: {
                      title: 'Keamanan',
                      sections: [],
                      content: (
                          <div className="w-full space-y-6 py-2">
                              {securityProps ? (
                                  <>
                                      {securityProps.mustChangePassword && (
                                          <p className="text-sm text-destructive">
                                              Akun ini masih memakai password
                                              sementara dari admin. Segera ganti
                                              password agar akun tetap aman.
                                          </p>
                                      )}
                                      <InertiaForm
                                          {...SecurityController.update.form()}
                                          options={{
                                              preserveScroll: true,
                                              preserveUrl: true,
                                          }}
                                          resetOnSuccess
                                          className="space-y-4"
                                      >
                                          {({ errors, processing }) => (
                                              <>
                                                  <div className="grid gap-2">
                                                      <Label htmlFor="dialog-current-password">
                                                          Password saat ini
                                                      </Label>
                                                      <PasswordInput
                                                          id="dialog-current-password"
                                                          name="current_password"
                                                          autoComplete="current-password"
                                                      />
                                                      <InputError
                                                          message={
                                                              errors.current_password
                                                          }
                                                      />
                                                  </div>
                                                  <div className="grid gap-2">
                                                      <Label htmlFor="dialog-new-password">
                                                          Password baru
                                                      </Label>
                                                      <PasswordInput
                                                          id="dialog-new-password"
                                                          name="password"
                                                          autoComplete="new-password"
                                                          passwordrules={
                                                              securityProps.passwordRules
                                                          }
                                                      />
                                                      <InputError
                                                          message={
                                                              errors.password
                                                          }
                                                      />
                                                  </div>
                                                  <div className="grid gap-2">
                                                      <Label htmlFor="dialog-confirm-password">
                                                          Konfirmasi password
                                                      </Label>
                                                      <PasswordInput
                                                          id="dialog-confirm-password"
                                                          name="password_confirmation"
                                                          autoComplete="new-password"
                                                          passwordrules={
                                                              securityProps.passwordRules
                                                          }
                                                      />
                                                      <InputError
                                                          message={
                                                              errors.password_confirmation
                                                          }
                                                      />
                                                  </div>
                                                  <Button disabled={processing}>
                                                      Simpan password
                                                  </Button>
                                              </>
                                          )}
                                      </InertiaForm>
                                      <ManageTwoFactor
                                          canManageTwoFactor={
                                              securityProps.canManageTwoFactor
                                          }
                                          requiresConfirmation={
                                              securityProps.requiresConfirmation
                                          }
                                          twoFactorEnabled={
                                              securityProps.twoFactorEnabled
                                          }
                                      />
                                      <ManagePasskeys
                                          canManagePasskeys={
                                              securityProps.canManagePasskeys
                                          }
                                          passkeys={securityProps.passkeys}
                                      />
                                  </>
                              ) : (
                                  <InertiaForm
                                      action="/settings/confirm-password"
                                      method="post"
                                      options={{
                                          preserveScroll: true,
                                          preserveUrl: true,
                                      }}
                                      onSuccess={() =>
                                          inertiaRouter.reload({
                                              only: ['profileSettings'],
                                          })
                                      }
                                      className="space-y-3"
                                  >
                                      {({ errors, processing }) => (
                                          <>
                                              <p className="text-sm text-muted-foreground">
                                                  Konfirmasi password diperlukan
                                                  untuk membuka pengaturan
                                                  keamanan.
                                              </p>
                                              <PasswordInput
                                                  name="password"
                                                  autoComplete="current-password"
                                              />
                                              <input
                                                  type="hidden"
                                                  name="return_to"
                                                  value={window.location.href}
                                              />
                                              <InputError
                                                  message={errors.password}
                                              />
                                              <Button disabled={processing}>
                                                  Konfirmasi password
                                              </Button>
                                          </>
                                      )}
                                  </InertiaForm>
                              )}
                          </div>
                      ),
                  },
              }
            : {}),
        ...(canAdmin && adminSettings
            ? {
                  admin: {
                      title: 'Admin',
                      sections: [],
                      content: (
                          <div className="flex items-center justify-between gap-4 py-2">
                              <div>
                                  <Label htmlFor="auto-deactivate-setting">
                                      Otomatis Nonaktifkan Periode Lama
                                  </Label>
                                  <p className="text-xs text-muted-foreground">
                                      Saat periode baru diaktifkan.
                                  </p>
                              </div>
                              <SmoothSwitch
                                  id="auto-deactivate-setting"
                                  checked={adminSettings.auto_deactivate}
                                  onCheckedChange={(checked) =>
                                      inertiaRouter.patch(
                                          '/settings/admin',
                                          { auto_deactivate: checked },
                                          { preserveScroll: true },
                                      )
                                  }
                              />
                          </div>
                      ),
                  },
              }
            : {}),
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Pengaturan</DialogTitle>
                    <DialogDescription>
                        Kelola profil, keamanan, dan pengaturan admin.
                    </DialogDescription>
                </DialogHeader>
                <StackPanel
                    className="max-w-none border-0"
                    pages={pages}
                    root="settings"
                />
            </DialogContent>
        </Dialog>
    );
}

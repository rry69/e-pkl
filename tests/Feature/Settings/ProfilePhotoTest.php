<?php

namespace Tests\Feature\Settings;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ProfilePhotoTest extends TestCase
{
    use RefreshDatabase;

    public function test_profile_photo_is_uploaded_compressed_and_replaces_the_old_one(): void
    {
        Storage::fake('public');
        $user = User::factory()->create(['avatar_seed' => 'test user:3']);
        $oldPath = "avatars/{$user->id}/lama.jpg";
        Storage::disk('public')->put($oldPath, 'lama');
        $user->forceFill(['profile_photo_path' => $oldPath])->save();

        $this->actingAs($user)
            ->post(route('profile.photo.update'), [
                'photo' => UploadedFile::fake()->image('aku.jpg', 2000, 1000),
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect(route('profile.edit'));

        $user->refresh();
        $this->assertNotNull($user->profile_photo_path);
        $this->assertStringEndsWith('.webp', $user->profile_photo_path);
        Storage::disk('public')->assertExists($user->profile_photo_path);
        Storage::disk('public')->assertMissing($oldPath);
        // The seed stays as the fallback shown when the photo is deleted.
        $this->assertSame('test user:3', $user->avatar_seed);

        $size = getimagesizefromstring(Storage::disk('public')->get($user->profile_photo_path));
        $this->assertNotFalse($size);
        $this->assertLessThanOrEqual(1024, max($size[0], $size[1]));
    }

    public function test_generated_avatar_can_be_saved_and_clears_the_uploaded_photo(): void
    {
        Storage::fake('public');
        $user = User::factory()->create();
        $path = "avatars/{$user->id}/foto.jpg";
        Storage::disk('public')->put($path, 'foto');
        $user->forceFill(['profile_photo_path' => $path])->save();

        $this->actingAs($user)
            ->post(route('profile.avatar.update'), ['avatar_seed' => 'budi santoso:7'])
            ->assertSessionHasNoErrors()
            ->assertRedirect(route('profile.edit'));

        $user->refresh();
        $this->assertSame('budi santoso:7', $user->avatar_seed);
        $this->assertNull($user->profile_photo_path);
        Storage::disk('public')->assertMissing($path);
    }

    public function test_profile_photo_can_be_deleted_and_generated_avatar_can_be_reset(): void
    {
        Storage::fake('public');
        $user = User::factory()->create(['avatar_seed' => 'test user:1']);
        $path = "avatars/{$user->id}/foto.webp";
        Storage::disk('public')->put($path, 'foto');
        $user->forceFill(['profile_photo_path' => $path])->save();

        $this->actingAs($user)
            ->delete(route('profile.photo.destroy'))
            ->assertSessionHasNoErrors();

        $user->refresh();
        $this->assertNull($user->profile_photo_path);
        $this->assertSame('test user:1', $user->avatar_seed);
        Storage::disk('public')->assertMissing($path);

        $this->actingAs($user)
            ->delete(route('profile.avatar.destroy'))
            ->assertSessionHasNoErrors();

        $this->assertNull($user->refresh()->avatar_seed);
    }

    public function test_profile_photo_rejects_non_images_oversized_files_and_bad_seeds(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->post(route('profile.photo.update'), [
                'photo' => UploadedFile::fake()->create('dokumen.pdf', 100, 'application/pdf'),
            ])
            ->assertSessionHasErrors('photo');

        $this->actingAs($user)
            ->post(route('profile.photo.update'), [
                'photo' => UploadedFile::fake()->image('besar.jpg')->size(6000),
            ])
            ->assertSessionHasErrors('photo');

        $this->actingAs($user)
            ->post(route('profile.avatar.update'), ['avatar_seed' => 'tanpa-variant'])
            ->assertSessionHasErrors('avatar_seed');

        $this->assertNull($user->refresh()->avatar_seed);
    }
}

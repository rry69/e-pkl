<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

class PklNotification extends Notification
{
    public function __construct(
        private readonly string $type,
        private readonly string $title,
        private readonly string $body,
        private readonly ?string $url = null,
        private readonly ?string $sourceKey = null,
        private readonly ?int $sourceId = null,
    ) {}

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * @return array<string, mixed>
     */
    public function toDatabase(object $notifiable): array
    {
        return [
            'type' => $this->type,
            'title' => $this->title,
            'body' => $this->body,
            'url' => $this->url,
            'source_key' => $this->sourceKey,
            'source_id' => $this->sourceId,
        ];
    }
}

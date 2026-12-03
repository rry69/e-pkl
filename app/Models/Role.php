<?php

namespace App\Models;

use Spatie\Permission\Models\Role as SpatieRole;

/**
 * @property int $id
 * @property string $name
 * @property string|null $label
 * @property string $guard_name
 */
class Role extends SpatieRole
{
    /**
     * @var list<string>
     */
    protected $fillable = ['name', 'label', 'guard_name'];
}

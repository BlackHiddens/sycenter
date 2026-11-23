<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    public function documents(): HasMany
    {
        return $this->hasMany(Document::class);
    }

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
        'role',
        'apps',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
        'veille_seen_at',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'apps' => 'array',
            'veille_seen_at' => 'datetime',
        ];
    }

    /** Journal des tâches (bilan), commentaires de journée et règles de travail (méthode). */
    public function taskEvents(): HasMany
    {
        return $this->hasMany(TaskEvent::class);
    }

    public function taskDays(): HasMany
    {
        return $this->hasMany(TaskDay::class);
    }

    public function workRules(): HasMany
    {
        return $this->hasMany(WorkRule::class);
    }

    /** Flux suivis dans l'app Veille. */
    public function feedSources(): HasMany
    {
        return $this->hasMany(FeedSource::class);
    }

    public function feedItems(): HasManyThrough
    {
        return $this->hasManyThrough(FeedItem::class, FeedSource::class);
    }

    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class);
    }

    public function practices(): HasMany
    {
        return $this->hasMany(Practice::class);
    }

    public function notes(): HasMany
    {
        return $this->hasMany(Note::class);
    }

    public function isOwner(): bool
    {
        return $this->role === 'owner';
    }

    /** Le rôle "viewer" consulte et télécharge, sans créer ni modifier. */
    public function canWrite(): bool
    {
        return $this->role !== 'viewer';
    }

    public function canUse(string $app): bool
    {
        $def = config("apps.$app");
        if (! $def || ! $def['active']) {
            return false;
        }
        if ($this->isOwner()) {
            return true;
        }

        return empty($def['owner_only']) && in_array($app, $this->apps ?? [], true);
    }
}

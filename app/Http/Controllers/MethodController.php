<?php

namespace App\Http\Controllers;

use App\Models\WorkRule;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

/** Méthode de travail : conseils d'organisation (config/method.php) et règles que chacun se donne. */
class MethodController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();

        return Inertia::render('tasks/method', [
            'moments' => config('method.moments'),
            'advices' => config('method.advices'),
            'rules' => $user->workRules()->orderBy('id')->get(['id', 'moment', 'title', 'body']),
            'openTasks' => $user->tasks()->onBoard()->where('status', '!=', 'done')->count(),
            'practiceCount' => $user->practices()->count(),
            'archivedCount' => $user->tasks()->archived()->count(),
            'canWrite' => $user->canWrite(),
        ]);
    }

    public function store(Request $request)
    {
        abort_unless($request->user()->canWrite(), 403);
        abort_if($request->user()->workRules()->count() >= 60, 422);
        $request->user()->workRules()->create($this->validated($request));

        return back();
    }

    public function update(Request $request, WorkRule $rule)
    {
        $this->guard($request, $rule);
        $rule->update($this->validated($request));

        return back();
    }

    public function destroy(Request $request, WorkRule $rule)
    {
        $this->guard($request, $rule);
        $rule->delete();

        return back();
    }

    private function guard(Request $request, WorkRule $rule): void
    {
        abort_unless($rule->user_id === $request->user()->id && $request->user()->canWrite(), 403);
    }

    private function validated(Request $request): array
    {
        return $request->validate([
            'moment' => ['required', Rule::in(array_keys(config('method.moments')))],
            'title' => 'required|string|max:120',
            'body' => 'nullable|string|max:600',
        ], [], ['moment' => 'moment', 'title' => 'règle', 'body' => 'précision']);
    }
}

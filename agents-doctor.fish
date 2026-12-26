#!/usr/bin/env fish

set script_dir (dirname (status --current-filename))
set repo (realpath "$script_dir")
set failed 0
set -g names
source "$repo/harnesses.fish"

function fail
    echo "error: $argv" >&2
    set -g failed 1
end

command -q bun; or begin
    echo "error: Bun is required to parse skill frontmatter" >&2
    exit 1
end

for file in AGENTS.global.md AGENTS.md
    if not test -e "$repo/$file"
        fail "missing $file"
    end
end

# Harnesses walk up parent directories, so a file in $HOME loads on top of each global file.
for stray in "$HOME/AGENTS.md" "$HOME/CLAUDE.md"
    if test -e "$stray"; or test -L "$stray"
        fail "$stray duplicates the global instructions in every project under \$HOME; remove it"
    end
end

set owned_skills
for skill in "$repo/skills"/*
    test -d "$skill"; and set owned_skills $owned_skills "$skill"
end
set vendor_skills
for skill in "$repo/vendor/skills"/*
    test -d "$skill"; and set vendor_skills $vendor_skills "$skill"
end

function check_skill --argument-names skill kind
    set dir_name (basename "$skill")
    set file "$skill/SKILL.md"

    if not test -e "$file"
        fail "$dir_name: missing SKILL.md"
        return
    end

    set error (bun -e '
        const text = await Bun.file(process.argv[1]).text()
        const header = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text)

        try {
            if (!header) throw Error("expected YAML frontmatter at the start of SKILL.md")

            const { name, description } = Bun.YAML.parse(header[1])

            if (typeof name !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name))
                throw Error("missing or invalid skill name")
            if (name !== process.argv[2]) throw Error("name must match directory name")

            if (typeof description !== "string" || !description.trim() || [...description].length > 1024)
                throw Error("expected a description of 1 to 1024 characters")
        } catch (error) {
            console.log(error.message)
            process.exit(1)
        }
    ' "$file" "$dir_name")
    or fail "$dir_name: $error"

    if contains -- "$dir_name" $names
        fail "$dir_name: duplicate skill name: $dir_name"
    else
        set -g names $names "$dir_name"
    end
    if test "$kind" = vendor; and not string match -q -- "*\"$dir_name\":*" (string collect < "$repo/vendor/skills-lock.json")
        fail "$dir_name: vendored skill missing from vendor/skills-lock.json; install it with the skills CLI from vendor/"
    end
end

for skill in $owned_skills
    check_skill $skill owned
end
for skill in $vendor_skills
    check_skill $skill vendor
end

# Skills name each other as "`<name>` skill"; a rename or removal must not leave a dangling name.
for file in "$repo"/AGENTS.md "$repo"/README.md (find "$repo/skills" -name '*.md')
    for name in (string match -r -a -g '`([a-z0-9-]+)` skill' < "$file")
        if not contains -- "$name" $names
            fail (string replace "$repo/" '' "$file")": names the missing skill $name"
        end
    end
end

for dest in $instruction_links
    set target (readlink "$dest")
    if test "$target" != "$repo/AGENTS.global.md"
        fail "$dest is not linked to $repo/AGENTS.global.md; run agents-sync.fish"
    end
end

# Each harness skills dir must be a real directory holding exactly one link per repo skill.
for dir in $skills_dirs
    if test -L "$dir"; or not test -d "$dir"
        fail "$dir must be a real directory; run agents-sync.fish"
        continue
    end

    for skill in $owned_skills $vendor_skills
        set target (readlink "$dir/"(basename "$skill"))
        if test "$target" != "$skill"
            fail "$dir/"(basename "$skill")" is not linked to $skill; run agents-sync.fish"
        end
    end

    for entry in "$dir"/*
        contains -- "$entry" $harness_owned; and continue

        if not test -L "$entry"
            fail "$entry is not a link to this repo; move it into skills/ or remove it"
        else if not test -e "$entry"
            fail "$entry is a broken link; run agents-sync.fish"
        end
    end
end

if test "$failed" -eq 1
    exit 1
end

echo "ok: "(count $owned_skills)" owned and "(count $vendor_skills)" vendored skills look valid"

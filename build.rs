use std::{
    path::{Path, PathBuf},
    process::Command,
};

/// Version that the binary reports when git or the release tags are missing,
/// for example in a shallow CI clone or a source tarball. `SeekiVersion`
/// parses only `YY.MAJOR.MINOR.PATCH[suffix]`, so the Cargo package version
/// (`X.Y.Z`) cannot serve here. The value sorts below every real release.
const FALLBACK_VERSION: &str = "0.0.0.0";

/// Calver release tags look like `v26.8.1.2` or `v26.8.1.2a`. The old flow
/// also pushed prerelease tags such as `v26.5.1.0n260424gf676446`. The
/// exclude pattern drops each tag with a letter that a digit follows.
const TAG_MATCH: &str = "v[0-9]*";
const TAG_EXCLUDE: &str = "v*[a-z]*[0-9]*";

fn main() {
    let manifest_dir = PathBuf::from(
        std::env::var("CARGO_MANIFEST_DIR").expect("Cargo sets CARGO_MANIFEST_DIR"),
    );
    watch_git_refs(&manifest_dir);

    let version = release_tag_version().unwrap_or_else(|| {
        println!(
            "cargo:warning=No calver release tag found. SEEKI_VERSION falls back to {FALLBACK_VERSION}."
        );
        FALLBACK_VERSION.to_string()
    });
    println!("cargo:rustc-env=SEEKI_VERSION={version}");

    let commit = git(&["rev-parse", "--short=12", "HEAD"]).unwrap_or_else(|| "unknown".to_string());
    println!("cargo:rustc-env=SEEKI_GIT_COMMIT={commit}");

    let built_at = Command::new("date")
        .args(["-u", "+%Y-%m-%dT%H:%M:%SZ"])
        .output()
        .ok()
        .filter(|o| o.status.success())
        .and_then(|o| String::from_utf8(o.stdout).ok())
        .map(|s| s.trim().to_string())
        .unwrap_or_else(|| "unknown".to_string());
    println!("cargo:rustc-env=SEEKI_BUILT_AT={built_at}");
}

/// Returns the nearest calver release tag that HEAD contains, without the `v`.
fn release_tag_version() -> Option<String> {
    let tag = git(&[
        "describe",
        "--tags",
        "--abbrev=0",
        "--match",
        TAG_MATCH,
        "--exclude",
        TAG_EXCLUDE,
    ])?;
    tag.strip_prefix('v').map(str::to_string)
}

/// Runs git and returns its trimmed stdout, or `None` when git fails.
fn git(args: &[&str]) -> Option<String> {
    Command::new("git")
        .args(args)
        .output()
        .ok()
        .filter(|output| output.status.success())
        .and_then(|output| String::from_utf8(output.stdout).ok())
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
}

/// Tells Cargo to run this script again when HEAD moves or a tag changes.
/// A worktree keeps HEAD in its own git dir and the refs in the common dir,
/// so the paths come from git and not from a fixed `.git/` prefix. Cargo
/// reruns the script on each build when a watched path is missing, so the
/// script watches only the paths that exist.
fn watch_git_refs(manifest_dir: &Path) {
    let resolve = |arg: &str| git(&["rev-parse", arg]).map(|dir| manifest_dir.join(dir));
    let Some(git_dir) = resolve("--git-dir") else {
        return;
    };
    let common_dir = resolve("--git-common-dir").unwrap_or_else(|| git_dir.clone());

    let candidates = [
        git_dir.join("HEAD"),
        common_dir.join("refs").join("heads"),
        common_dir.join("refs").join("tags"),
        common_dir.join("packed-refs"),
    ];
    for path in candidates.iter().filter(|path| path.exists()) {
        println!("cargo:rerun-if-changed={}", path.display());
    }
}

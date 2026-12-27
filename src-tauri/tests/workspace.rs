// Compiles the real src/workspace.rs here so that its private functions can be tested.
#![allow(dead_code)]
use serde::Serialize;
use tauri_plugin_dialog::FilePath;

// Stand-ins for the crate root items that workspace.rs imports. No test here uses them.
struct Documents;
#[derive(Serialize)]
struct Document {
    can_overwrite: bool,
    id: usize,
    name: String,
    bytes: Vec<u8>,
}
fn register(_: &Documents, _: FilePath, _: Vec<u8>) -> Result<Document, String> {
    unimplemented!()
}

mod workspace {
    include!("../src/workspace.rs");

    #[cfg(desktop)]
    mod creation {
        use super::*;

        #[test]
        fn index_lists_visible_folders() {
            let dir = tempfile::tempdir().unwrap();
            let root = dir.path().canonicalize().unwrap();
            for name in ["notes", "notes/empty", ".hidden", "node_modules"] {
                fs::create_dir(root.join(name)).unwrap();
            }
            #[cfg(unix)]
            std::os::unix::fs::symlink(root.join("notes"), root.join("link")).unwrap();
            assert_eq!(
                scan(&root).unwrap().dirs,
                [root.clone(), root.join("notes"), root.join("notes/empty")]
            );
        }

        #[test]
        fn create_files_and_folders_at_root_and_nested() {
            let dir = tempfile::tempdir().unwrap();
            let root = dir.path().canonicalize().unwrap();
            fs::write(root.join("old.md"), b"old").unwrap();
            let mut index = scan(&root).unwrap();

            // (parent, name, directory, expected index, expected path)
            for (parent, name, directory, position, path) in [
                (0, "notes", true, 1, "notes"),
                (1, "deep.md", true, 2, "notes/deep.md"),
                (0, "a", false, 1, "a.md"),
                (1, "b.md", false, 2, "notes/b.md"),
                (2, "c.markdown", false, 3, "notes/deep.md/c.markdown"),
                (2, "D.MD", false, 4, "notes/deep.md/D.MD"),
                (0, "v1.2", false, 5, "v1.2.md"),
                (0, "COM10", false, 6, "COM10.md"),
                (0, "console", true, 3, "console"),
            ] {
                let created = create(&mut index, parent, name, directory).unwrap();
                assert_eq!((created.index, created.path.as_str()), (position, path));
                let list = if directory { &index.dirs } else { &index.files };
                assert_eq!(list[position], root.join(path));
                if directory {
                    assert!(root.join(path).is_dir());
                } else {
                    assert_eq!(fs::read(root.join(path)).unwrap(), b"");
                }
            }
            // Only the created items are on disk, so a rescan finds the same set.
            index.files.sort();
            index.dirs.sort();
            let rescan = scan(&root).unwrap();
            assert_eq!((index.dirs, index.files), (rescan.dirs, rescan.files));
        }

        #[test]
        fn create_never_replaces_existing_items() {
            let dir = tempfile::tempdir().unwrap();
            let root = dir.path().canonicalize().unwrap();
            let bytes = b"\xef\xbb\xbf# Keep\r\n\xff\0";
            fs::write(root.join("a.md"), bytes).unwrap();
            fs::create_dir(root.join("notes")).unwrap();
            fs::write(root.join("notes/inner.md"), bytes).unwrap();
            fs::create_dir(root.join("folder.md")).unwrap();
            let mut index = scan(&root).unwrap();
            let before = (index.dirs.clone(), index.files.clone());

            for (name, directory, existing) in [
                ("a.md", false, "a.md"),
                ("a", false, "a.md"),
                ("a.md", true, "a.md"),
                ("notes", true, "notes"),
                ("folder", false, "folder.md"),
            ] {
                assert_eq!(
                    create(&mut index, 0, name, directory).err(),
                    Some(format!("{existing} already exists."))
                );
            }
            assert_eq!((index.dirs, index.files), before);
            let rescan = scan(&root).unwrap();
            assert_eq!((rescan.dirs, rescan.files), before);
            assert_eq!(fs::read(root.join("a.md")).unwrap(), bytes);
            assert_eq!(fs::read(root.join("notes/inner.md")).unwrap(), bytes);
        }

        #[test]
        fn create_refuses_invalid_names_and_unknown_parents() {
            let dir = tempfile::tempdir().unwrap();
            let outer = dir.path().canonicalize().unwrap();
            let root = outer.join("library");
            fs::create_dir_all(root.join("sub")).unwrap();
            let mut index = scan(&root).unwrap();
            let before = (index.dirs.clone(), index.files.clone());

            for name in [
                "",
                ".",
                "..",
                ".hidden",
                "node_modules",
                "sub/a",
                "sub\\a",
                "../a",
                "/a",
                "C:a",
                "a?",
                "a\0b",
                "a\nb",
                "a\u{7f}",
                "a.",
                "a ",
                "CON.md",
                "con",
                "com1",
                "LPT9.txt",
                "nul .md",
                "Aux.tar.md",
                "prn",
                "COM¹",
                "lpt³.md",
                "CONIN$",
                "conout$.md",
            ] {
                for directory in [false, true] {
                    assert!(
                        create(&mut index, 0, name, directory).is_err(),
                        "{name:?} directory={directory}"
                    );
                }
            }
            for directory in [false, true] {
                assert!(create(&mut index, 2, "a", directory).is_err());
                assert!(create(&mut index, usize::MAX, "a", directory).is_err());
                assert!(create(&mut Index::default(), 0, "a", directory).is_err());
            }
            assert_eq!((index.dirs, index.files), before);
            // Nothing appeared beside the library, in it or in its subfolder.
            let count = |path: &Path| fs::read_dir(path).unwrap().count();
            assert_eq!(
                (count(&outer), count(&root), count(&root.join("sub"))),
                (1, 1, 0)
            );
        }

        #[test]
        fn create_refuses_moved_or_redirected_parents() {
            let dir = tempfile::tempdir().unwrap();
            let outer = dir.path().canonicalize().unwrap();
            let root = outer.join("library");
            let outside = outer.join("outside");
            fs::create_dir_all(root.join("sub/deep")).unwrap();
            fs::create_dir_all(outside.join("deep")).unwrap();
            let mut index = scan(&root).unwrap();
            let before = (index.dirs.clone(), index.files.clone());
            // Try both the changed folder and the folder below it.
            let refuse = |index: &mut Index| {
                for (parent, directory) in [(1, false), (1, true), (2, false), (2, true)] {
                    assert!(create(index, parent, "a", directory).is_err());
                }
            };

            fs::remove_dir_all(root.join("sub")).unwrap();
            refuse(&mut index);
            assert!(!root.join("sub").exists());

            fs::write(root.join("sub"), b"file").unwrap();
            refuse(&mut index);
            assert_eq!(fs::read(root.join("sub")).unwrap(), b"file");

            #[cfg(unix)]
            {
                fs::remove_file(root.join("sub")).unwrap();
                std::os::unix::fs::symlink(&outside, root.join("sub")).unwrap();
                refuse(&mut index);
                assert_eq!(fs::read_dir(&outside).unwrap().count(), 1);
                assert_eq!(fs::read_dir(outside.join("deep")).unwrap().count(), 0);
            }
            assert_eq!((index.dirs, index.files), before);
        }
    }
}

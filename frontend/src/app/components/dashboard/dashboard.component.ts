import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService, User } from '../../services/auth.service';
import { NotesService, Note } from '../../services/notes.service';
import { FoldersService, Folder } from '../../services/folders.service';
import { NoteEditorComponent } from '../notes/note-editor/note-editor.component';
import { ConfirmationDialogComponent } from '../shared/confirmation-dialog/confirmation-dialog.component';
import { FolderDialogComponent } from '../shared/folder-dialog/folder-dialog.component';


@Component({
  selector: 'app-dashboard',
  imports: [CommonModule, NoteEditorComponent, ConfirmationDialogComponent, FolderDialogComponent],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
})
export class DashboardComponent implements OnInit {
  currentUser: User | null = null;
  notes: Note[] = [];
  folders: Folder[] = [];
  selectedNote: Note | null = null;
  selectedFolder: Folder | null = null;
  isCreatingNote = false;
  searchQuery = '';
  loading = true;
  draggedNote: Note | null = null;
  newFolderName = '';
  newParentFolderId: number | null = null;
  
  // Confirmation dialog state
  showDeleteDialog = false;
  folderToDelete: Folder | null = null;
  
  // Note deletion dialog state
  showDeleteNoteDialog = false;
  noteToDelete: Note | null = null;
  
  // Folder creation dialog state
  showFolderDialog = false;
  
  // Folder edit dialog state
  showEditFolderDialog = false;
  folderToEdit: Folder | null = null;
  
  // Folder expansion state
  expandedFolders: Set<number> = new Set();


  constructor(
    private authService: AuthService,
    private notesService: NotesService,
    private foldersService: FoldersService,
    private router: Router
  ) {}

  ngOnInit(): void {
  this.loadUserData();

  // Load notes
  this.loadNotes().subscribe(notes => {
    this.notes = notes;
    this.loading = false;

    if (this.notes.length > 0) {
      this.selectedNote = this.notes[0];
      this.isCreatingNote = false;
    } else {
      this.selectedNote = null;
      this.isCreatingNote = true;
    }
  });

  // 🔥 Subscribe to folder updates
  this.foldersService.folders$.subscribe(folders => {
    this.folders = folders;
  });

  // 🔥 Load folders initially
  this.foldersService.refreshFolders();

  // User subscription
  this.authService.currentUser$.subscribe((user) => {
    console.log('Current user data received:', user); // Debug log
    this.currentUser = user;
  });
}

onDeleteFolder(folder: any) {
  if (!folder) return;
  
  // Show confirmation dialog
  this.folderToDelete = folder;
  this.showDeleteDialog = true;
}

confirmDeleteFolder() {
  if (!this.folderToDelete) return;

  this.foldersService.deleteFolder(this.folderToDelete.folder_id).subscribe({
    next: (res) => {
      // remove folder from array
      this.folders = this.folders.filter(f => f.folder_id !== this.folderToDelete!.folder_id);

      // if deleted folder was selected, reset selection
      if (this.selectedFolder?.folder_id === this.folderToDelete!.folder_id) {
        this.selectedFolder = null;
      }
      
      // Close dialog and reset
      this.showDeleteDialog = false;
      this.folderToDelete = null;
    },
    error: (err) => {
      console.error("Failed to delete folder:", err);
      this.showDeleteDialog = false;
      this.folderToDelete = null;
      alert("Could not delete folder. Try again.");
    }
  });
}

cancelDeleteFolder() {
  this.showDeleteDialog = false;
  this.folderToDelete = null;
}

getDeleteMessage(): string {
  if (!this.folderToDelete) return 'Are you sure you want to delete this folder?';
  return `Are you sure you want to delete folder "${this.folderToDelete.folder_name}"? All notes inside will be kept but unassigned.`;
}


  private loadUserData(): void {
    this.authService.getCurrentUser().subscribe({
      next: (user) => {
        this.currentUser = user;
      },
      error: () => {
        this.logout();
      },
    });
  }

 private loadNotes() {
  return this.notesService.getAllNotes().pipe(
  );
}
onDragStart(note: Note) {
  this.draggedNote = note;
}

onDragEnd() {
  this.draggedNote = null;
}

onFolderDragOver(event: DragEvent) {
  event.preventDefault(); // Needed for drop to work
}

onFolderDrop(folder: Folder | null) {
  event?.preventDefault();

  if (!this.draggedNote) return;

  const targetFolderId = folder ? folder.folder_id : undefined;

  this.notesService.updateNote(this.draggedNote.note_id, {
    note_title: this.draggedNote.note_title,
    note_content: this.draggedNote.note_content,
    folder_id: targetFolderId
  }).subscribe({
    next: () => {
      console.log("✔ Note moved to folder:", folder);

      // REFRESH notes so UI updates
      this.loadNotes().subscribe(notes => {
        this.notes = notes;
        
        // Keep the moved note selected
        this.selectedNote = this.notes.find(n => n.note_id === this.draggedNote!.note_id) || null;
        
        // Expand the target folder if moving into a folder
        if (folder) {
          this.expandedFolders.add(folder.folder_id);
        }
      });

      // Clear drag state
      this.draggedNote = null;
    },
    error: err => {
      console.error("Move failed:", err);
      this.draggedNote = null;
    }
  });
}


  logout(): void {
    this.authService.logout().subscribe({
      next: () => {
        this.router.navigate(['/login']);
      },
      error: () => {
        // Force logout even if API call fails
        this.router.navigate(['/login']);
      },
    });
  }

  onNoteSelected(note: Note): void {
    this.selectedNote = note;
    this.isCreatingNote = false;
  }

  onNewNote(): void {
    this.selectedNote = null;
    this.isCreatingNote = true;
  }

  onNoteSaved(note: Note) {
  this.notesService.getAllNotes().subscribe({
    next: (notes) => {
      this.notes = notes;

      // Find the newly created note in the list
      const saved = this.notes.find(n => n.note_id === note.note_id);

      this.selectedNote = saved || note; // fallback if needed
      this.isCreatingNote = false;
    },
    error: (err) => console.error(err)
  });
}
onCreateFolder() {
  this.showFolderDialog = true;
}

onEditFolder(folder: Folder): void {
  this.folderToEdit = folder;
  this.showEditFolderDialog = true;
}

confirmEditFolder(newName: string): void {
  if (!this.folderToEdit || !newName.trim()) return;

  this.foldersService.updateFolder(this.folderToEdit.folder_id, {
    folder_name: newName.trim(),
    parent_folder_id: this.folderToEdit.parent_folder_id
  }).subscribe({
    next: (updatedFolder) => {
      // Update the folder in the local array
      const index = this.folders.findIndex(f => f.folder_id === updatedFolder.folder_id);
      if (index !== -1) {
        this.folders[index] = updatedFolder;
      }
      this.showEditFolderDialog = false;
      this.folderToEdit = null;
    },
    error: (err) => {
      console.error('Failed to update folder:', err);
      alert('Could not update folder. Try again.');
      this.showEditFolderDialog = false;
      this.folderToEdit = null;
    }
  });
}

cancelEditFolder(): void {
  this.showEditFolderDialog = false;
  this.folderToEdit = null;
}

confirmCreateFolder(folderName: string) {
  const parentId = this.selectedFolder ? this.selectedFolder.folder_id : undefined;

  this.foldersService.createFolder({
    folder_name: folderName,
    parent_folder_id: parentId
  }).subscribe({
    next: (createdFolder) => {
      console.log("Folder created:", createdFolder);
      this.showFolderDialog = false;
      // Automatically refreshes due to service refreshFolders()
    },
    error: (err) => {
      console.error("Error creating folder:", err);
      this.showFolderDialog = false;
      alert("Folder creation failed");
    }
  });
}

cancelCreateFolder() {
  this.showFolderDialog = false;
}

getFolderDepth(id: number): number {
  let depth = 0;
  let folder = this.folders.find(f => f.folder_id === id);

  while (folder && folder.parent_folder_id) {
    depth++;
    folder = this.folders.find(f => f.folder_id === folder!.parent_folder_id);
  }

  return depth;
}

getFolderPath(id: number): string {
  const folder = this.folders.find(f => f.folder_id === id);
  if (!folder) return '';

  if (!folder.parent_folder_id) return folder.folder_name;

  return this.getFolderPath(folder.parent_folder_id) + ' / ' + folder.folder_name;
}



  onNoteDeleted() {

  this.loadNotes().subscribe(notes => {
    this.notes = notes;

    const notesInFolder = this.selectedFolder
      ? this.notes.filter(n => n.folder_id === this.selectedFolder!.folder_id)
      : this.notes;

    if (notesInFolder.length > 0) {
      this.selectedNote = notesInFolder[0];
      this.isCreatingNote = false;
    } else {
      this.selectedNote = null;
      this.isCreatingNote = true;
    }
  });
}



  onFolderSelected(folder: Folder | null): void {
  this.selectedFolder = folder;

  // Filter notes belonging to selected folder
  const notesInFolder = this.notes.filter(n => n.folder_id === folder?.folder_id);

  if (notesInFolder.length > 0) {
    // Folder contains notes → show first
    this.selectedNote = notesInFolder[0];
    this.isCreatingNote = false;
  } else {
    // Folder empty → show New Note screen
    this.selectedNote = null;
    this.isCreatingNote = true;
  }
}


  getFilteredNotes(): Note[] {
    let filteredNotes = this.notes;

    // Filter by folder
    if (this.selectedFolder) {
      filteredNotes = filteredNotes.filter(
        (note) => note.folder_id === this.selectedFolder!.folder_id
      );
    }

    // Filter by search query
    if (this.searchQuery.trim()) {
      const query = this.searchQuery.toLowerCase();
      filteredNotes = filteredNotes.filter(
        (note) =>
          note.note_title.toLowerCase().includes(query) ||
          note.note_content.toLowerCase().includes(query)
      );
    }

    return filteredNotes;
  }

  onSearchChange(event: any): void {
    this.searchQuery = event.target.value;
  }
  
  getNotesWithoutFolder(): Note[] {
    return this.notes.filter(note => !note.folder_id);
  }
  
  getNotesInFolder(folderId: number): Note[] {
    return this.notes.filter(note => note.folder_id === folderId);
  }
  
  toggleFolder(folderId: number): void {
    if (this.expandedFolders.has(folderId)) {
      this.expandedFolders.delete(folderId);
    } else {
      this.expandedFolders.add(folderId);
    }
  }
  
  isFolderExpanded(folderId: number): boolean {
    return this.expandedFolders.has(folderId);
  }
  
  onDeleteNoteFromSidebar(note: Note): void {
    if (!note) return;
    
    // Show confirmation dialog
    this.noteToDelete = note;
    this.showDeleteNoteDialog = true;
  }
  
  confirmDeleteNote(): void {
    if (!this.noteToDelete) return;
    
    this.notesService.deleteNote(this.noteToDelete.note_id).subscribe({
      next: () => {
        // Remove from local array
        this.notes = this.notes.filter(n => n.note_id !== this.noteToDelete!.note_id);
        
        // If deleted note was selected, clear selection
        if (this.selectedNote?.note_id === this.noteToDelete!.note_id) {
          this.selectedNote = null;
          this.isCreatingNote = true;
        }
        
        // Close dialog
        this.showDeleteNoteDialog = false;
        this.noteToDelete = null;
      },
      error: (err) => {
        console.error('Failed to delete note:', err);
        this.showDeleteNoteDialog = false;
        this.noteToDelete = null;
        alert('Failed to delete note. Please try again.');
      }
    });
  }
  
  cancelDeleteNote(): void {
    this.showDeleteNoteDialog = false;
    this.noteToDelete = null;
  }
  
  getNoteDeleteMessage(): string {
    if (!this.noteToDelete) return 'Are you sure you want to delete this note?';
    const username = this.currentUser?.username || 'User';
    return `${username}, are you sure you want to delete "${this.noteToDelete.note_title}"?`;
  }
}

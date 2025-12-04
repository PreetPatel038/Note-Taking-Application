import { Component, Input, Output, EventEmitter, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-folder-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './folder-dialog.component.html',
  styleUrls: ['./folder-dialog.component.css']
})
export class FolderDialogComponent implements OnChanges {
  @Input() isVisible: boolean = false;
  @Input() title: string = 'Create New Folder';
  @Input() initialValue: string = '';
  
  @Output() confirmed = new EventEmitter<string>();
  @Output() cancelled = new EventEmitter<void>();

  folderName: string = '';

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['initialValue'] && changes['initialValue'].currentValue !== undefined) {
      this.folderName = this.initialValue;
    }
    if (changes['isVisible'] && changes['isVisible'].currentValue === true && !this.initialValue) {
      this.folderName = '';
    }
  }

  onConfirm() {
    if (this.folderName.trim()) {
      this.confirmed.emit(this.folderName.trim());
      this.folderName = ''; // Reset
    }
  }

  onCancel() {
    this.folderName = ''; // Reset
    this.cancelled.emit();
  }

  onBackdropClick(event: MouseEvent) {
    if ((event.target as HTMLElement).classList.contains('modal-backdrop-custom')) {
      this.onCancel();
    }
  }
}

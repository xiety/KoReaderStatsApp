import { Component, input, output } from '@angular/core';
import { IconComponent } from '../ui/icon.component';

@Component({
  selector: 'app-file-upload',
  imports: [IconComponent],
  templateUrl: './file-upload.component.html',
  styleUrl: './file-upload.component.css'
})
export class FileUploadComponent {
  readonly error = input<string | null>(null);
  readonly canCancel = input<boolean>(false);

  readonly fileSelected = output<File>();
  readonly loadExample = output<void>();
  readonly cancel = output<void>();

  protected onFileChange(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    if (inputEl.files?.length) {
      this.fileSelected.emit(inputEl.files[0]);
    }
  }

  protected onExampleClick(): void {
    this.loadExample.emit();
  }

  protected onCancel(): void {
    this.cancel.emit();
  }
}

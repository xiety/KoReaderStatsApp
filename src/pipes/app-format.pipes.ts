import { Pipe, PipeTransform } from '@angular/core';
import { DateFormatPreset, ValueFormat, formatDate, formatValue } from '../utils/format.utils';

@Pipe({ name: 'appDate' })
export class AppDatePipe implements PipeTransform {
  transform(value: Date | string | number, preset: DateFormatPreset = 'date'): string {
    return formatDate(value, preset);
  }
}

@Pipe({ name: 'appFormat' })
export class AppFormatPipe implements PipeTransform {
  transform(value: number, format: ValueFormat): string {
    return formatValue(value, format);
  }
}

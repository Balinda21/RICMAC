#!/usr/bin/env perl
# Idempotent bulk dark-mode class adder.
# For each source class, append a dark: variant ONLY when not already followed by " dark:".
use strict;
use warnings;

my @rules = (
  # Backgrounds
  ['bg-white',                'bg-white dark:bg-gray-800'],
  ['bg-slate-50',             'bg-slate-50 dark:bg-white/[0.03]'],
  ['bg-slate-100',            'bg-slate-100 dark:bg-white/[0.06]'],
  ['hover:bg-slate-50',       'hover:bg-slate-50 dark:hover:bg-white/[0.05]'],
  ['bg-brand-50',             'bg-brand-50 dark:bg-brand-500/[0.12]'],
  ['bg-amber-50',             'bg-amber-50 dark:bg-amber-500/[0.12]'],
  ['bg-blue-50',              'bg-blue-50 dark:bg-blue-500/[0.12]'],
  ['bg-emerald-50',           'bg-emerald-50 dark:bg-emerald-500/[0.12]'],
  ['bg-violet-50',            'bg-violet-50 dark:bg-violet-500/[0.12]'],

  # Borders
  ['border-slate-50',         'border-slate-50 dark:border-white/[0.04]'],
  ['border-slate-100',        'border-slate-100 dark:border-white/[0.06]'],
  ['border-slate-200',        'border-slate-200 dark:border-white/[0.08]'],
  ['border-brand-100',        'border-brand-100 dark:border-brand-500/[0.2]'],
  ['border-amber-100',        'border-amber-100 dark:border-amber-500/[0.2]'],
  ['border-blue-100',         'border-blue-100 dark:border-blue-500/[0.2]'],
  ['border-emerald-100',      'border-emerald-100 dark:border-emerald-500/[0.2]'],

  # Divides
  ['divide-slate-50',         'divide-slate-50 dark:divide-white/[0.04]'],
  ['divide-slate-100',        'divide-slate-100 dark:divide-white/[0.06]'],

  # Text
  ['text-slate-900',          'text-slate-900 dark:text-white'],
  ['text-slate-800',          'text-slate-800 dark:text-gray-100'],
  ['text-slate-700',          'text-slate-700 dark:text-gray-200'],
  ['text-slate-600',          'text-slate-600 dark:text-gray-300'],
  ['text-slate-500',          'text-slate-500 dark:text-gray-400'],
  ['text-slate-400',          'text-slate-400 dark:text-gray-500'],
  ['text-slate-300',          'text-slate-300 dark:text-gray-600'],
  ['text-brand-700',          'text-brand-700 dark:text-brand-300'],
  ['text-brand-600',          'text-brand-600 dark:text-brand-300'],
  ['text-brand-800',          'text-brand-800 dark:text-brand-200'],
);

for my $file (@ARGV) {
  open(my $fh, '<', $file) or die "Cannot read $file: $!";
  local $/;
  my $content = <$fh>;
  close $fh;

  my $original = $content;

  for my $rule (@rules) {
    my ($src, $repl) = @$rule;
    my $esc = quotemeta($src);
    # Replace src only if NOT followed by " dark:" (avoid double-applying)
    $content =~ s/(?<![\w\/\-])$esc(?!\s+dark:)(?![\w\/\-])/$repl/g;
  }

  if ($content ne $original) {
    open(my $out, '>', $file) or die "Cannot write $file: $!";
    print $out $content;
    close $out;
    print "updated: $file\n";
  }
}

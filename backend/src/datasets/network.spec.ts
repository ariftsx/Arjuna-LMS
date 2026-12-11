import { computeNetwork, type NetworkItem } from './network';
import type { DatasetRow } from './datasets.service';

const row = (over: Partial<DatasetRow>): NetworkItem => ({
  row: {
    Log: 'log',
    Course_ID: 'MK001',
    Lecturer_ID: 'L',
    Student_ID: 'S',
    Lecturer_Sentiment: 'Positif',
    Student_Sentiment: 'Positif',
    Lecturer_Emotion: 'Happiness',
    Student_Emotion: 'Happiness',
    Lecturer_SUS: 65,
    Student_SUS: 80,
    ...over,
  } as DatasetRow,
});

const pick = (emotion: string, key: string) => `${emotion}/${key}.webp`;

describe('computeNetwork', () => {
  const items: NetworkItem[] = [
    row({}),
    row({ Student_SUS: 70, Student_Emotion: 'Fear' }), // tepat 70 -> high
    row({ Student_SUS: 50 }),
    row({ Student_Sentiment: 'Negatif', Student_Emotion: 'Sadness', Student_SUS: '' }),
    row({ Course_ID: 'MK002' }),
    row({ Student_Emotion: '' }), // tanpa label
  ];

  it('groups sentiment -> course -> SUS bucket with emotion distribution', () => {
    const net = computeNetwork(items, 'student', pick, true);
    expect(net.total).toBe(5);
    expect(net.unlabeled).toBe(1);
    expect(net.susThreshold).toBe(70);
    expect(net.emotionImages.Happiness).toBe('Happiness/representative.webp');
    expect(net.sentiments.map((s) => s.sentiment)).toEqual(['Positive', 'Negative']);

    const pos = net.sentiments[0];
    expect(pos.count).toBe(4);
    expect(pos.courses.map((c) => c.courseCode)).toEqual(['MK001', 'MK002']);

    const mk1 = pos.courses[0];
    expect(mk1.courseName).toBe('Human-Computer Interaction');
    expect(mk1.count).toBe(3);
    expect(mk1.emotions).toEqual({ Happiness: 2, Anger: 0, Fear: 1, Disgust: 0, Sadness: 0 });

    const [high, low] = mk1.sus;
    expect(high.bucket).toBe('high');
    expect(high.count).toBe(2);
    expect(high.meanSus).toBe(75);
    expect(high.emotions.Fear).toBe(1);
    expect(low.bucket).toBe('low');
    expect(low.count).toBe(1);

    const neg = net.sentiments[1].courses[0];
    expect(neg.sus.map((g) => [g.bucket, g.count])).toEqual([
      ['high', 0],
      ['low', 0],
      ['none', 1],
    ]);
    expect(neg.sus[2].emotions.Sadness).toBe(1);
    expect(net.sentiments[0].courses[1].sus.map((g) => [g.bucket, g.count])).toEqual([
      ['high', 1],
      ['low', 0],
    ]);
  });

  it('uses lecturer columns for the lecturer perspective', () => {
    const net = computeNetwork([row({ Lecturer_Sentiment: 'Negatif', Lecturer_Emotion: 'Anger' })], 'lecturer', pick, true);
    const g = net.sentiments[0];
    expect(g.sentiment).toBe('Negative');
    expect(g.courses[0].sus[1]).toMatchObject({ bucket: 'low', meanSus: 65, emotions: { Anger: 1 } });
  });
});

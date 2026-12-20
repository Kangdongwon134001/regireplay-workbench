# 검증 재현

저장소의 `research` 폴더에서 다음 명령을 실행합니다. Python 3와 Node.js가 필요합니다.

```text
python economics.py
python verify_vectors.py ..
```

주소표 도구 비교는 외부 저장소를 별도로 준비합니다.

```text
git clone https://github.com/nsfxdyj/modbus-regmap.git
git -C modbus-regmap checkout e74cb5f7bace11c9c482e107c95d5c08568f6709
python compare_public.py --tool modbus-regmap/modbus_regmap.py
```

비교 도구는 변경이 있으면 종료 코드 1을 반환합니다. 스크립트는 이 동작을 확인하고 결과를 출력합니다. `evidence`에는 실행 결과가 들어 있습니다. 모든 장치 값은 기능 시험용 합성 자료입니다.
